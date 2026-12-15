import { randomUUID } from "node:crypto";
import ts from "typescript";
import type {
  AnalysisStatus,
  AnalysisCategory,
  AnalysisRequest,
  AnalysisResponse,
  Finding,
  FindingSeverity,
  SourceFileInput,
  TruncationReason,
} from "./types.js";
import type { AnalysisLimits } from "./limits.js";

interface RuleDefinition {
  ruleId: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  category: AnalysisCategory;
  suggestedFix: string;
}

const ruleDefinitions = {
  "no-console-log": {
    ruleId: "no-console-log",
    title: "Console logging left in source",
    description:
      "Console output can expose implementation details and create noise in browser developer tools.",
    severity: "low",
    category: "quality",
    suggestedFix: "Remove the console.log call or use the application's approved logging utility.",
  },
  "no-debugger": {
    ruleId: "no-debugger",
    title: "Debugger statement left in source",
    description:
      "A debugger statement can pause execution for users when developer tools are open.",
    severity: "medium",
    category: "quality",
    suggestedFix: "Remove the debugger statement before shipping this code.",
  },
  "no-eval": {
    ruleId: "no-eval",
    title: "Dynamic code evaluation",
    description:
      "eval executes a string as code, making behavior difficult to audit and increasing injection risk.",
    severity: "critical",
    category: "security",
    suggestedFix: "Replace eval with explicit parsing or a safe, purpose-built operation.",
  },
  "img-alt": {
    ruleId: "img-alt",
    title: "Image is missing alternative text",
    description:
      "An image without an alt attribute may not have an accessible text alternative.",
    severity: "medium",
    category: "accessibility",
    suggestedFix:
      "Add descriptive alt text, or use alt=\"\" when the image is purely decorative.",
  },
  "target-blank-rel": {
    ruleId: "target-blank-rel",
    title: "New-tab link is missing a safe rel value",
    description:
      "A link opened in a new tab should declare noopener or noreferrer to prevent access to its opener.",
    severity: "medium",
    category: "security",
    suggestedFix: 'Add rel="noopener noreferrer" to the link.',
  },
  "react-dangerously-set-inner-html": {
    ruleId: "react-dangerously-set-inner-html",
    title: "Direct HTML injection",
    description:
      "dangerouslySetInnerHTML inserts raw HTML into the rendered page and can introduce cross-site scripting.",
    severity: "high",
    category: "security",
    suggestedFix:
      "Prefer rendering elements normally; if raw HTML is required, sanitize it with a trusted sanitizer first.",
  },
} satisfies Record<string, RuleDefinition>;

function getScriptKind(filePath: string): ts.ScriptKind {
  const extension = filePath.slice(filePath.lastIndexOf(".")).toLowerCase();
  if (extension === ".tsx") return ts.ScriptKind.TSX;
  if (extension === ".jsx") return ts.ScriptKind.JSX;
  if ([".ts", ".mts", ".cts"].includes(extension)) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function unwrapExpression(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function getStaticString(
  attribute: ts.JsxAttribute | undefined,
): string | undefined {
  if (!attribute?.initializer) return undefined;
  if (ts.isStringLiteral(attribute.initializer)) {
    return attribute.initializer.text;
  }
  if (
    ts.isJsxExpression(attribute.initializer) &&
    attribute.initializer.expression
  ) {
    const expression = unwrapExpression(attribute.initializer.expression);
    if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
      return expression.text;
    }
  }
  return undefined;
}

function getAttribute(
  attributes: ts.JsxAttributes,
  name: string,
): ts.JsxAttribute | undefined {
  return attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  );
}

function isConsoleLog(expression: ts.Expression): boolean {
  const target = unwrapExpression(expression);
  if (ts.isPropertyAccessExpression(target)) {
    const base = unwrapExpression(target.expression);
    return (
      target.name.text === "log" &&
      ts.isIdentifier(base) &&
      base.text === "console"
    );
  }
  if (
    ts.isElementAccessExpression(target) &&
    target.argumentExpression &&
    ts.isStringLiteral(target.argumentExpression)
  ) {
    const base = unwrapExpression(target.expression);
    return (
      target.argumentExpression.text === "log" &&
      ts.isIdentifier(base) &&
      base.text === "console"
    );
  }
  return false;
}

function isUnsafeEval(expression: ts.Expression): boolean {
  const target = unwrapExpression(expression);
  if (ts.isIdentifier(target)) return target.text === "eval";
  if (ts.isPropertyAccessExpression(target)) {
    const base = unwrapExpression(target.expression);
    return (
      target.name.text === "eval" &&
      ts.isIdentifier(base) &&
      (base.text === "window" || base.text === "globalThis")
    );
  }
  if (
    ts.isElementAccessExpression(target) &&
    target.argumentExpression &&
    ts.isStringLiteral(target.argumentExpression)
  ) {
    const base = unwrapExpression(target.expression);
    return (
      target.argumentExpression.text === "eval" &&
      ts.isIdentifier(base) &&
      (base.text === "window" || base.text === "globalThis")
    );
  }
  return false;
}

interface AnalysisState {
  readonly limits: AnalysisLimits;
  readonly findings: Finding[];
  filesAnalyzed: number;
  workUnits: number;
  truncationReason: TruncationReason | null;
}

function reportFinding(
  state: AnalysisState,
  ruleId: keyof typeof ruleDefinitions,
  sourceFile: ts.SourceFile,
  node: ts.Node,
  filePath: string,
  selectedCategories: ReadonlySet<AnalysisCategory>,
) {
  const rule = ruleDefinitions[ruleId];
  if (!selectedCategories.has(rule.category)) return;
  if (state.findings.length >= state.limits.maxFindings) {
    state.truncationReason = "finding_limit";
    return;
  }
  const { line } = sourceFile.getLineAndCharacterOfPosition(
    node.getStart(sourceFile),
  );

  state.findings.push({
    id: randomUUID(),
    ...rule,
    filePath,
    line: line + 1,
  });
}

function analyzeFile(
  file: SourceFileInput,
  selectedCategories: ReadonlySet<AnalysisCategory>,
  state: AnalysisState,
): void {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    [".jsx", ".tsx"].includes(file.path.slice(file.path.lastIndexOf(".")).toLowerCase())
      ? ts.LanguageVariant.JSX
      : ts.LanguageVariant.Standard,
    file.content,
  );
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) {
    if (state.workUnits >= state.limits.maxAnalysisWork) {
      state.truncationReason = "work_budget";
      return;
    }
    state.workUnits += 1;
  }

  const sourceFile = ts.createSourceFile(
    file.path,
    file.content,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(file.path),
  );
  function visit(node: ts.Node) {
    if (state.truncationReason !== null) return;
    if (state.workUnits >= state.limits.maxAnalysisWork) {
      state.truncationReason = "work_budget";
      return;
    }
    state.workUnits += 1;

    if (ts.isCallExpression(node) && isConsoleLog(node.expression)) {
      reportFinding(state, "no-console-log", sourceFile, node, file.path, selectedCategories);
    }

    if (ts.isDebuggerStatement(node)) {
      reportFinding(state, "no-debugger", sourceFile, node, file.path, selectedCategories);
    }

    if (ts.isCallExpression(node) && isUnsafeEval(node.expression)) {
      reportFinding(state, "no-eval", sourceFile, node, file.path, selectedCategories);
    }

    if (state.truncationReason !== null) return;

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tagName = node.tagName;
      if (ts.isIdentifier(tagName) && tagName.text === "img") {
        if (!getAttribute(node.attributes, "alt")) {
          reportFinding(state, "img-alt", sourceFile, node, file.path, selectedCategories);
        }
      }

      if (state.truncationReason !== null) return;

      if (ts.isIdentifier(tagName) && tagName.text === "a") {
        const target = getStaticString(getAttribute(node.attributes, "target"));
        if (target === "_blank") {
          const rel = getStaticString(getAttribute(node.attributes, "rel"));
          const safeRel = rel?.toLowerCase().split(/\s+/).some(
            (token) => token === "noopener" || token === "noreferrer",
          );
          if (!safeRel) {
            reportFinding(
              state,
              "target-blank-rel",
              sourceFile,
              node,
              file.path,
              selectedCategories,
            );
          }
        }
      }

      if (state.truncationReason !== null) return;

      if (getAttribute(node.attributes, "dangerouslySetInnerHTML")) {
        reportFinding(
          state,
          "react-dangerously-set-inner-html",
          sourceFile,
          node,
          file.path,
          selectedCategories,
        );
      }
    }

    if (state.truncationReason !== null) return;
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

export function analyze(
  request: AnalysisRequest,
  limits: AnalysisLimits,
): AnalysisResponse {
  const state: AnalysisState = {
    limits,
    findings: [],
    filesAnalyzed: 0,
    workUnits: 0,
    truncationReason: null,
  };
  const selectedCategories = new Set(request.categories);
  for (const file of request.files) {
    if (state.truncationReason !== null) break;
    state.filesAnalyzed += 1;
    analyzeFile(file, selectedCategories, state);
  }

  const severityCounts: AnalysisResponse["summary"]["severityCounts"] = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  for (const finding of state.findings) {
    severityCounts[finding.severity] += 1;
  }

  const analysisStatus: AnalysisStatus =
    state.truncationReason === null ? "complete" : "truncated";
  return {
    analysisStatus,
    truncationReason: state.truncationReason,
    summary: {
      totalFiles: request.files.length,
      filesAnalyzed: state.filesAnalyzed,
      totalIssues: state.findings.length,
      severityCounts,
    },
    findings: state.findings,
  };
}

export function isAnalysisCategory(value: unknown): value is AnalysisCategory {
  return (
    typeof value === "string" &&
    (value === "functional" ||
      value === "quality" ||
      value === "accessibility" ||
      value === "security" ||
      value === "performance")
  );
}
