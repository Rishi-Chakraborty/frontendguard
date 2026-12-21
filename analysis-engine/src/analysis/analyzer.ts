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
  "no-empty-catch": {
    ruleId: "no-empty-catch",
    title: "Empty catch block",
    description:
      "A catch block without meaningful statements silently discards errors and can hide failures.",
    severity: "low",
    category: "quality",
    suggestedFix:
      "Handle the error or rethrow it instead of silently ignoring it.",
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
  "jsx-button-name": {
    ruleId: "jsx-button-name",
    title: "Button has no detectable accessible name",
    description:
      "The native button has no detectable text, accessible label, labelled-by reference, or title.",
    severity: "medium",
    category: "accessibility",
    suggestedFix:
      "Provide meaningful text content or a non-empty aria-label, aria-labelledby, or title attribute.",
  },
  "jsx-control-label": {
    ruleId: "jsx-control-label",
    title: "Form control has no detectable accessible label",
    description:
      "The native form control has no detectable text label or accessible naming attribute.",
    severity: "medium",
    category: "accessibility",
    suggestedFix:
      "Associate the control with a meaningful <label> or provide a non-empty aria-label, aria-labelledby, or title attribute.",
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
  "react-list-key": {
    ruleId: "react-list-key",
    title: "Missing React list key",
    description:
      "JSX returned directly from a .map() callback commonly forms a React list and should have a key so React can identify elements between renders.",
    severity: "medium",
    category: "functional",
    suggestedFix:
      "Add a stable key prop to the returned root element; use <React.Fragment key={...}> instead of a shorthand fragment. Key uniqueness and stability are not verified.",
  },
  "react-event-handler-shape": {
    ruleId: "react-event-handler-shape",
    title: "Potentially incorrect event handler",
    description:
      "This event-handler expression invokes a function during rendering instead of passing a callback. Some functions intentionally return callbacks, so verify this usage.",
    severity: "medium",
    category: "functional",
    suggestedFix:
      "Pass a function reference or wrap the call in an arrow function when it should run after the event.",
  },
  "react-state-mutation": {
    ruleId: "react-state-mutation",
    title: "Potential React state mutation",
    description:
      "A React state array or object appears to be mutated and the same state reference is then passed to its setter. This syntax-based check does not resolve aliases or complex scopes.",
    severity: "high",
    category: "functional",
    suggestedFix:
      "Create a new array or object when updating state, then pass the new reference to the setter.",
  },
  "react-effect-deps": {
    ruleId: "react-effect-deps",
    title: "Potentially incomplete useEffect dependencies",
    description:
      "This effect references a component parameter or local binding that is not listed in its dependency array. Verify whether the value should be included.",
    severity: "medium",
    category: "functional",
    suggestedFix:
      "Include the referenced value in the dependency array, or restructure the effect if it should not react to that value.",
  },
  "react-hooks-location": {
    ruleId: "react-hooks-location",
    title: "Potential Rules of Hooks violation",
    description:
      "A React Hook appears outside the top level of a recognized function component or custom Hook, or inside conditional control flow.",
    severity: "high",
    category: "functional",
    suggestedFix:
      "Call Hooks unconditionally at the top level of a React function component or custom Hook.",
  },
} satisfies Record<string, RuleDefinition>;

type JsxRoot = ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment;

const eventHandlerAttributes = new Set([
  "onClick",
  "onChange",
  "onSubmit",
  "onBlur",
  "onFocus",
  "onKeyDown",
  "onKeyUp",
  "onMouseEnter",
  "onMouseLeave",
]);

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
    ts.isSatisfiesExpression(current) ||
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

type ButtonNameState = "named" | "unnamed" | "unknown";

function getStaticAttributeNameState(
  attribute: ts.JsxAttribute | undefined,
  state: AnalysisState,
): ButtonNameState {
  if (!consumeAnalysisWork(state)) return "unknown";
  if (!attribute) return "unnamed";
  if (!attribute.initializer) return "unnamed";
  if (ts.isStringLiteral(attribute.initializer)) {
    return attribute.initializer.text.trim().length > 0 ? "named" : "unnamed";
  }
  if (!ts.isJsxExpression(attribute.initializer) || !attribute.initializer.expression) {
    return "unnamed";
  }
  const expression = unwrapExpression(attribute.initializer.expression);
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
    return expression.text.trim().length > 0 ? "named" : "unnamed";
  }
  return "unknown";
}

function getJsxChildrenNameState(
  children: readonly ts.JsxChild[],
  state: AnalysisState,
  unknownTakesPrecedence = false,
): ButtonNameState {
  let hasUnknown = false;
  let hasNamed = false;
  for (const child of children) {
    if (!consumeAnalysisWork(state)) return "unknown";
    if (ts.isJsxText(child)) {
      if (child.text.trim().length > 0) {
        if (!unknownTakesPrecedence) return "named";
        hasNamed = true;
      }
      continue;
    }
    if (ts.isJsxExpression(child)) {
      if (!child.expression) continue;
      const expression = unwrapExpression(child.expression);
      if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
        if (expression.text.trim().length > 0) {
          if (!unknownTakesPrecedence) return "named";
          hasNamed = true;
        }
        continue;
      }
      hasUnknown = true;
      continue;
    }
    if (ts.isJsxSelfClosingElement(child)) {
      if (
        unknownTakesPrecedence &&
        child.attributes.properties.some(ts.isJsxSpreadAttribute)
      ) {
        hasUnknown = true;
      }
      if (
        ts.isIdentifier(child.tagName) &&
        child.tagName.text === "img"
      ) {
        if (child.attributes.properties.some(ts.isJsxSpreadAttribute)) {
          hasUnknown = true;
          continue;
        }
        const altState = getStaticAttributeNameState(
          getAttribute(child.attributes, "alt"),
          state,
        );
        if (state.truncationReason !== null) return "unknown";
        if (altState === "named") {
          if (!unknownTakesPrecedence) return "named";
          hasNamed = true;
        }
        if (altState === "unknown") hasUnknown = true;
      }
      continue;
    }
    if (ts.isJsxElement(child) || ts.isJsxFragment(child)) {
      if (
        unknownTakesPrecedence &&
        ts.isJsxElement(child) &&
        child.openingElement.attributes.properties.some(ts.isJsxSpreadAttribute)
      ) {
        hasUnknown = true;
      }
      const nestedState = getJsxChildrenNameState(
        child.children,
        state,
        unknownTakesPrecedence,
      );
      if (nestedState === "named") {
        if (!unknownTakesPrecedence) return "named";
        hasNamed = true;
      }
      if (nestedState === "unknown") hasUnknown = true;
      continue;
    }
  }
  if (unknownTakesPrecedence && hasUnknown) return "unknown";
  if (hasNamed) return "named";
  return hasUnknown ? "unknown" : "unnamed";
}

function getButtonNameState(
  node: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  state: AnalysisState,
): ButtonNameState {
  if (node.attributes.properties.some(ts.isJsxSpreadAttribute)) return "unknown";

  let hasUnknownAttribute = false;
  for (const name of ["aria-label", "aria-labelledby", "title"]) {
    const attributeState = getStaticAttributeNameState(getAttribute(node.attributes, name), state);
    if (state.truncationReason !== null) return "unknown";
    if (attributeState === "named") return "named";
    if (attributeState === "unknown") hasUnknownAttribute = true;
  }

  const children =
    ts.isJsxOpeningElement(node) && ts.isJsxElement(node.parent)
      ? node.parent.children
      : [];
  const childrenState = getJsxChildrenNameState(children, state);
  if (childrenState === "named") return "named";
  if (childrenState === "unknown" || hasUnknownAttribute) return "unknown";
  return "unnamed";
}

interface ControlLabelIndex {
  readonly idCounts: ReadonlyMap<string, number>;
  readonly labelsByFor: ReadonlyMap<string, ButtonNameState>;
  readonly wrappingLabels: ReadonlyMap<ts.JsxElement, ButtonNameState>;
}

function buildControlLabelIndex(
  sourceFile: ts.SourceFile,
  state: AnalysisState,
): ControlLabelIndex | undefined {
  const idCounts = new Map<string, number>();
  const labelsByFor = new Map<string, ButtonNameState>();
  const wrappingLabels = new Map<ts.JsxElement, ButtonNameState>();

  function visit(node: ts.Node): void {
    if (state.truncationReason !== null || !consumeAnalysisWork(state)) return;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const idAttribute = getAttribute(node.attributes, "id");
      const id = getStaticString(idAttribute);
      if (id !== undefined && id.length > 0) {
        idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
      }

      if (ts.isIdentifier(node.tagName) && node.tagName.text === "label") {
        const labelElement =
          ts.isJsxOpeningElement(node) && ts.isJsxElement(node.parent)
            ? node.parent
            : undefined;
        const labelState = labelElement
          ? getJsxChildrenNameState(labelElement.children, state, true)
          : "unnamed";
        if (state.truncationReason !== null) return;
        if (labelElement) wrappingLabels.set(labelElement, labelState);

        const htmlFor = getAttribute(node.attributes, "htmlFor");
        if (htmlFor?.initializer) {
          const targetId = getStaticString(htmlFor);
          if (targetId !== undefined && targetId.length > 0) {
            const previousState = labelsByFor.get(targetId);
            labelsByFor.set(
              targetId,
              previousState === "named" || labelState === "named"
                ? "named"
                : previousState === "unknown" || labelState === "unknown"
                  ? "unknown"
                  : "unnamed",
            );
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  if (state.truncationReason !== null) return undefined;
  return { idCounts, labelsByFor, wrappingLabels };
}

function getWrappingLabelNameState(
  node: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  labelIndex: ControlLabelIndex,
  state: AnalysisState,
): ButtonNameState {
  let hasUnknown = false;
  let current: ts.Node | undefined = node.parent;
  while (current) {
    if (!consumeAnalysisWork(state)) return "unknown";
    if (
      ts.isJsxElement(current) &&
      ts.isIdentifier(current.openingElement.tagName) &&
      current.openingElement.tagName.text === "label"
    ) {
      const labelState = labelIndex.wrappingLabels.get(current) ?? "unnamed";
      if (labelState === "named") return "named";
      if (labelState === "unknown") hasUnknown = true;
    }
    current = current.parent;
  }
  return hasUnknown ? "unknown" : "unnamed";
}

function getControlNameState(
  node: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  labelIndex: ControlLabelIndex,
  state: AnalysisState,
): ButtonNameState {
  if (node.attributes.properties.some(ts.isJsxSpreadAttribute)) return "unknown";

  const tagName = node.tagName;
  if (!ts.isIdentifier(tagName)) return "unknown";
  let hasUnknown = false;
  if (tagName.text === "input") {
    const typeAttribute = getAttribute(node.attributes, "type");
    const typeState = getStaticAttributeNameState(typeAttribute, state);
    if (state.truncationReason !== null) return "unknown";
    if (typeState === "unknown") return "unknown";
    const inputType = getStaticString(typeAttribute)?.trim().toLowerCase();
    if (inputType === "hidden") {
      return "named";
    }
    const nativeNameAttribute =
      inputType === "submit" || inputType === "reset" || inputType === "button"
        ? getAttribute(node.attributes, "value")
        : inputType === "image"
          ? getAttribute(node.attributes, "alt")
          : undefined;
    if (nativeNameAttribute) {
      const nativeNameState = getStaticAttributeNameState(nativeNameAttribute, state);
      if (state.truncationReason !== null) return "unknown";
      if (nativeNameState === "named") return "named";
      if (nativeNameState === "unknown") hasUnknown = true;
    }
  }

  for (const name of ["aria-label", "aria-labelledby", "title"]) {
    const attributeState = getStaticAttributeNameState(
      getAttribute(node.attributes, name),
      state,
    );
    if (state.truncationReason !== null) return "unknown";
    if (attributeState === "named") return "named";
    if (attributeState === "unknown") hasUnknown = true;
  }

  const idAttribute = getAttribute(node.attributes, "id");
  const idState = getStaticAttributeNameState(idAttribute, state);
  if (state.truncationReason !== null) return "unknown";
  const id = getStaticString(idAttribute);
  if (idState === "unknown") hasUnknown = true;

  const wrappingLabelState = getWrappingLabelNameState(node, labelIndex, state);
  if (state.truncationReason !== null) return "unknown";
  if (wrappingLabelState === "named") return "named";
  if (wrappingLabelState === "unknown") hasUnknown = true;

  if (id !== undefined && id.length > 0) {
    const explicitLabelState = labelIndex.labelsByFor.get(id);
    if (explicitLabelState === "named" || explicitLabelState === "unknown") {
      if ((labelIndex.idCounts.get(id) ?? 0) > 1) {
        hasUnknown = true;
      } else {
        if (explicitLabelState === "named") return "named";
        if (explicitLabelState === "unknown") hasUnknown = true;
      }
    }
  }

  return hasUnknown ? "unknown" : "unnamed";
}

function getJsxRoots(expression: ts.Expression): JsxRoot[] {
  const root = unwrapExpression(expression);
  if (
    ts.isJsxElement(root) ||
    ts.isJsxSelfClosingElement(root) ||
    ts.isJsxFragment(root)
  ) {
    return [root];
  }
  if (ts.isConditionalExpression(root)) {
    return [
      ...getJsxRoots(root.whenTrue),
      ...getJsxRoots(root.whenFalse),
    ];
  }
  if (ts.isBinaryExpression(root) && root.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    return getJsxRoots(root.right);
  }
  if (ts.isArrayLiteralExpression(root)) {
    return root.elements.flatMap((element) =>
      ts.isSpreadElement(element) ? [] : getJsxRoots(element),
    );
  }
  return [];
}

function getCallbackReturnExpressions(callback: ts.Expression): ts.Expression[] {
  const target = unwrapExpression(callback);
  let body: ts.ConciseBody;
  if (ts.isArrowFunction(target) || ts.isFunctionExpression(target)) {
    body = target.body;
  } else {
    return [];
  }
  if (!ts.isBlock(body)) return [body];

  const returned: ts.Expression[] = [];
  function visit(node: ts.Node) {
    if (node !== body && ts.isFunctionLike(node)) return;
    if (ts.isReturnStatement(node)) {
      if (node.expression) returned.push(node.expression);
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(body);
  return returned;
}

function hasExplicitKey(root: JsxRoot): boolean {
  if (ts.isJsxFragment(root)) return false;
  const attributes = ts.isJsxElement(root)
    ? root.openingElement.attributes
    : root.attributes;
  return attributes.properties.some(
    (property) =>
      ts.isJsxSpreadAttribute(property) ||
      (ts.isJsxAttribute(property) && property.name.getText() === "key"),
  );
}

function getLastAttribute(
  properties: readonly ts.JsxAttributeLike[],
  name: string,
): ts.JsxAttribute | undefined {
  for (let index = properties.length - 1; index >= 0; index -= 1) {
    const property = properties[index];
    if (
      property &&
      ts.isJsxAttribute(property) &&
      property.name.getText() === name
    ) {
      return property;
    }
  }
  return undefined;
}

function getLastSpreadIndex(properties: readonly ts.JsxAttributeLike[]): number {
  for (let index = properties.length - 1; index >= 0; index -= 1) {
    const property = properties[index];
    if (property && ts.isJsxSpreadAttribute(property)) return index;
  }
  return -1;
}

function hasSafeRelValue(rel: string | undefined): boolean {
  return rel?.toLowerCase().split(/\s+/).some(
    (token) => token === "noopener" || token === "noreferrer",
  ) ?? false;
}

function isMapCall(node: ts.CallExpression): boolean {
  return (
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === "map" &&
    node.arguments.length > 0
  );
}

function getEventHandlerInvocation(
  attribute: ts.JsxAttribute,
): ts.CallExpression | undefined {
  if (!eventHandlerAttributes.has(attribute.name.getText()) || !attribute.initializer) {
    return undefined;
  }
  if (!ts.isJsxExpression(attribute.initializer) || !attribute.initializer.expression) {
    return undefined;
  }
  const expression = unwrapExpression(attribute.initializer.expression);
  return ts.isCallExpression(expression) ? expression : undefined;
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
  readonly reactFunctionCache: Map<ts.Node, boolean>;
  filesAnalyzed: number;
  workUnits: number;
  truncationReason: TruncationReason | null;
}

interface ReactStateBinding {
  stateName: string;
  setterName: string;
  stateDeclaration: ts.Identifier;
  setterDeclaration: ts.Identifier;
}

const mutatingStateMethods = new Set([
  "push",
  "pop",
  "shift",
  "unshift",
  "splice",
  "sort",
  "reverse",
]);

const builtInHookNames = new Set([
  "useState",
  "useEffect",
  "useContext",
  "useReducer",
  "useMemo",
  "useCallback",
  "useRef",
  "useLayoutEffect",
  "useId",
]);

function consumeAnalysisWork(state: AnalysisState): boolean {
  if (state.workUnits >= state.limits.maxAnalysisWork) {
    state.truncationReason = "work_budget";
    return false;
  }
  state.workUnits += 1;
  return true;
}

function isFunctionLikeDeclaration(
  node: ts.Node,
): node is ts.FunctionLikeDeclaration {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node) ||
    ts.isConstructorDeclaration(node)
  );
}

function getCalleeName(expression: ts.Expression): string | undefined {
  const target = unwrapExpression(expression);
  if (ts.isIdentifier(target)) return target.text;
  if (ts.isPropertyAccessExpression(target)) {
    const receiver = unwrapExpression(target.expression);
    if (ts.isIdentifier(receiver) && receiver.text === "React") {
      return target.name.text;
    }
  }
  return undefined;
}

function isUseStateCall(expression: ts.Expression | undefined): boolean {
  if (!expression) return false;
  const target = unwrapExpression(expression);
  return (
    ts.isCallExpression(target) &&
    getCalleeName(target.expression) === "useState"
  );
}

function getFunctionName(node: ts.FunctionLikeDeclaration): string | undefined {
  if (
    (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) &&
    node.name
  ) {
    return node.name.text;
  }

  if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) {
    return undefined;
  }
  let parent = node.parent;
  while (
    ts.isParenthesizedExpression(parent) ||
    ts.isAsExpression(parent) ||
    ts.isSatisfiesExpression(parent) ||
    ts.isNonNullExpression(parent)
  ) {
    parent = parent.parent;
  }

  if (
    ts.isVariableDeclaration(parent) &&
    parent.initializer &&
    unwrapExpression(parent.initializer) === node &&
    ts.isIdentifier(parent.name)
  ) {
    return parent.name.text;
  }
  if (
    ts.isPropertyAssignment(parent) &&
    unwrapExpression(parent.initializer) === node &&
    ts.isIdentifier(parent.name)
  ) {
    return parent.name.text;
  }
  return undefined;
}

function isCustomHookName(name: string | undefined): boolean {
  return name !== undefined && /^use[A-Z]/.test(name);
}

function isReactValueExpression(
  expression: ts.Expression,
  state: AnalysisState,
): boolean {
  if (!consumeAnalysisWork(state)) return false;
  const value = unwrapExpression(expression);
  if (
    value.kind === ts.SyntaxKind.NullKeyword ||
    ts.isJsxElement(value) ||
    ts.isJsxSelfClosingElement(value) ||
    ts.isJsxFragment(value)
  ) {
    return true;
  }
  if (ts.isConditionalExpression(value)) {
    return (
      isReactValueExpression(value.whenTrue, state) &&
      isReactValueExpression(value.whenFalse, state)
    );
  }
  if (ts.isArrayLiteralExpression(value)) {
    return value.elements.every(
      (element) =>
        ts.isExpression(element) && isReactValueExpression(element, state),
    );
  }
  if (
    ts.isCallExpression(value) &&
    ts.isPropertyAccessExpression(unwrapExpression(value.expression))
  ) {
    const callee = unwrapExpression(value.expression);
    const receiver = ts.isPropertyAccessExpression(callee)
      ? unwrapExpression(callee.expression)
      : undefined;
    return (
      ts.isPropertyAccessExpression(callee) &&
      callee.name.text === "createElement" &&
      receiver !== undefined &&
      ts.isIdentifier(receiver) &&
      receiver.text === "React"
    );
  }
  return false;
}

function functionReturnsReactValue(
  node: ts.FunctionLikeDeclaration,
  state: AnalysisState,
): boolean {
  if (!node.body) return false;
  if (!ts.isBlock(node.body)) {
    return isReactValueExpression(node.body, state);
  }

  let hasReturn = false;
  let allReturnsAreReactValues = true;
  function visit(current: ts.Node): void {
    if (!allReturnsAreReactValues || !consumeAnalysisWork(state)) return;
    if (current !== node.body && ts.isFunctionLike(current)) return;
    if (ts.isReturnStatement(current)) {
      hasReturn = true;
      if (!current.expression || !isReactValueExpression(current.expression, state)) {
        allReturnsAreReactValues = false;
      }
      return;
    }
    ts.forEachChild(current, visit);
  }
  visit(node.body);
  return hasReturn && allReturnsAreReactValues;
}

function isReactFunction(
  node: ts.FunctionLikeDeclaration,
  state: AnalysisState,
): boolean {
  const cached = state.reactFunctionCache.get(node);
  if (cached !== undefined) return cached;

  const name = getFunctionName(node);
  const isReactFunction =
    isCustomHookName(name) ||
    (name !== undefined &&
      /^[A-Z]/.test(name) &&
      functionReturnsReactValue(node, state));
  state.reactFunctionCache.set(node, isReactFunction);
  return isReactFunction;
}

function getEnclosingReactFunction(
  node: ts.Node,
  state: AnalysisState,
): ts.FunctionLikeDeclaration | undefined {
  for (let current = node.parent; current; current = current.parent) {
    if (!consumeAnalysisWork(state)) return undefined;
    if (!isFunctionLikeDeclaration(current)) continue;
    return isReactFunction(current, state) ? current : undefined;
  }
  return undefined;
}

function getBindingNames(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) =>
    ts.isOmittedExpression(element) ? [] : getBindingNames(element.name),
  );
}

function collectReactStateBindings(
  node: ts.FunctionLikeDeclaration,
): ReactStateBinding[] {
  if (!node.body || !ts.isBlock(node.body)) return [];
  const bindings: ReactStateBinding[] = [];

  for (const statement of node.body.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (
        !ts.isArrayBindingPattern(declaration.name) ||
        !isUseStateCall(declaration.initializer)
      ) {
        continue;
      }
      const stateName = declaration.name.elements[0];
      const setterName = declaration.name.elements[1];
      if (
        !stateName ||
        !setterName ||
        !ts.isBindingElement(stateName) ||
        !ts.isBindingElement(setterName) ||
        !ts.isIdentifier(stateName.name) ||
        !ts.isIdentifier(setterName.name)
      ) {
        continue;
      }
      bindings.push({
        stateName: stateName.name.text,
        setterName: setterName.name.text,
        stateDeclaration: stateName.name,
        setterDeclaration: setterName.name,
      });
    }
  }
  return bindings;
}

function getScopedDeclarations(
  scope: ts.Node,
  state: AnalysisState,
): ts.Identifier[] | undefined {
  const declarations = new Set<ts.Identifier>();
  function addName(name: ts.BindingName): void {
    collectBindingIdentifiers(name, declarations);
  }
  function addStatements(statements: readonly ts.Statement[]): boolean {
    for (const statement of statements) {
      if (!consumeAnalysisWork(state)) return false;
      if (ts.isVariableStatement(statement)) {
        if ((statement.declarationList.flags & ts.NodeFlags.BlockScoped) === 0) {
          continue;
        }
        for (const declaration of statement.declarationList.declarations) {
          addName(declaration.name);
        }
      } else if (
        (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) &&
        statement.name
      ) {
        declarations.add(statement.name);
      }
    }
    return true;
  }

  if (ts.isBlock(scope)) {
    return addStatements(scope.statements) ? [...declarations] : undefined;
  }
  if (ts.isCaseBlock(scope)) {
    for (const clause of scope.clauses) {
      if (!addStatements(clause.statements)) return undefined;
    }
    return [...declarations];
  }
  if (ts.isForStatement(scope)) {
    if (scope.initializer && ts.isVariableDeclarationList(scope.initializer)) {
      for (const declaration of scope.initializer.declarations) addName(declaration.name);
    }
    return [...declarations];
  }
  if (ts.isForInStatement(scope) || ts.isForOfStatement(scope)) {
    if (ts.isVariableDeclarationList(scope.initializer)) {
      for (const declaration of scope.initializer.declarations) addName(declaration.name);
    }
    return [...declarations];
  }
  if (ts.isCatchClause(scope)) {
    if (scope.variableDeclaration) addName(scope.variableDeclaration.name);
    return [...declarations];
  }
  if (isFunctionLikeDeclaration(scope)) {
    for (const parameter of scope.parameters) addName(parameter.name);
    if (
      (ts.isFunctionDeclaration(scope) || ts.isFunctionExpression(scope)) &&
      scope.name
    ) {
      declarations.add(scope.name);
    }
    const body = scope.body;
    if (!body) return [...declarations];

    let completed = true;
    function visit(current: ts.Node): void {
      if (!completed || !consumeAnalysisWork(state)) {
        completed = false;
        return;
      }
      if (current !== body && isFunctionLikeDeclaration(current)) return;
      const parent = current.parent;
      if (
        ts.isVariableDeclaration(current) &&
        ts.isVariableDeclarationList(parent) &&
        (parent.flags & ts.NodeFlags.BlockScoped) === 0
      ) {
        addName(current.name);
      }
      ts.forEachChild(current, visit);
    }
    visit(body);
    return completed ? [...declarations] : undefined;
  }
  return [...declarations];
}

function findLexicalDeclaration(
  use: ts.Node,
  name: string,
  boundary: ts.Node,
  state: AnalysisState,
): ts.Identifier | undefined {
  for (let current: ts.Node | undefined = use; current; current = current.parent) {
    if (!consumeAnalysisWork(state)) return undefined;
    const declarations = getScopedDeclarations(current, state);
    if (state.truncationReason !== null) return undefined;
    const declaration = declarations?.find((candidate) => candidate.text === name);
    if (declaration) return declaration;
    if (current === boundary) break;
  }
  return undefined;
}

function getRootIdentifier(expression: ts.Expression): ts.Identifier | undefined {
  const target = unwrapExpression(expression);
  if (ts.isIdentifier(target)) return target;
  if (ts.isPropertyAccessExpression(target)) {
    return getRootIdentifier(target.expression);
  }
  if (ts.isElementAccessExpression(target)) {
    return getRootIdentifier(target.expression);
  }
  return undefined;
}

type ControlFlowPath = readonly (readonly [ts.Node, string])[];

function getControlFlowArm(parent: ts.Node, child: ts.Node): string | undefined {
  if (ts.isIfStatement(parent)) {
    if (child === parent.thenStatement) return "then";
    if (child === parent.elseStatement) return "else";
  }
  if (ts.isConditionalExpression(parent)) {
    if (child === parent.whenTrue) return "true";
    if (child === parent.whenFalse) return "false";
  }
  if (
    (ts.isForStatement(parent) ||
      ts.isForInStatement(parent) ||
      ts.isForOfStatement(parent) ||
      ts.isWhileStatement(parent) ||
      ts.isDoStatement(parent)) &&
    child === parent.statement
  ) {
    return "loop";
  }
  if (
    ts.isBinaryExpression(parent) &&
    child === parent.right &&
    (parent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
      parent.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
      parent.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)
  ) {
    return "right";
  }
  if (ts.isCaseBlock(parent) && ts.isCaseOrDefaultClause(child)) {
    return `case:${child.pos}`;
  }
  if (ts.isTryStatement(parent)) {
    if (child === parent.tryBlock) return "try";
    if (child === parent.catchClause) return "catch";
    if (child === parent.finallyBlock) return "finally";
  }
  return undefined;
}

function sameControlFlowPath(left: ControlFlowPath, right: ControlFlowPath): boolean {
  return (
    left.length === right.length &&
    left.every(([node, arm], index) => {
      const other = right[index];
      return other !== undefined && other[0] === node && other[1] === arm;
    })
  );
}

function analyzeStateMutationScope(
  scope: ts.FunctionLikeDeclaration,
  component: ts.FunctionLikeDeclaration,
  bindings: readonly ReactStateBinding[],
  sourceFile: ts.SourceFile,
  filePath: string,
  selectedCategories: ReadonlySet<AnalysisCategory>,
  state: AnalysisState,
): void {
  if (!scope.body || !ts.isBlock(scope.body)) return;
  if (bindings.length === 0) return;

  const bindingsByState = new Map<string, ReactStateBinding>();
  const bindingsBySetterAndState = new Map<string, ReactStateBinding>();
  for (const binding of bindings) {
    if (!consumeAnalysisWork(state)) return;
    bindingsByState.set(binding.stateName, binding);
    bindingsBySetterAndState.set(
      `${binding.setterName}\u0000${binding.stateName}`,
      binding,
    );
  }

  const mutations: Array<{
    binding: ReactStateBinding;
    node: ts.Node;
    path: ControlFlowPath;
  }> = [];
  const setterCalls: Array<{
    binding: ReactStateBinding;
    node: ts.CallExpression;
    path: ControlFlowPath;
  }> = [];

  function visit(current: ts.Node, path: ControlFlowPath): void {
    if (state.truncationReason !== null || !consumeAnalysisWork(state)) return;
    if (current !== scope.body && ts.isFunctionLike(current)) return;

    if (ts.isCallExpression(current)) {
      const expression = unwrapExpression(current.expression);
      if (ts.isPropertyAccessExpression(expression)) {
        const method = expression.name.text;
        const receiver = getRootIdentifier(expression.expression);
        if (receiver && mutatingStateMethods.has(method)) {
          const binding = bindingsByState.get(receiver.text);
          if (
            binding &&
            findLexicalDeclaration(
              receiver,
              binding.stateName,
              component,
              state,
            ) === binding.stateDeclaration
          ) {
            mutations.push({ binding, node: current, path });
          }
        }
      } else if (ts.isIdentifier(expression) && current.arguments.length === 1) {
        const firstArgument = current.arguments[0];
        if (!firstArgument) return;
        const argument = unwrapExpression(firstArgument);
        if (ts.isIdentifier(argument)) {
          const binding = bindingsBySetterAndState.get(
            `${expression.text}\u0000${argument.text}`,
          );
          if (
            binding &&
            findLexicalDeclaration(
              expression,
              binding.setterName,
              component,
              state,
            ) === binding.setterDeclaration &&
            findLexicalDeclaration(
              argument,
              binding.stateName,
              component,
              state,
            ) === binding.stateDeclaration
          ) {
            setterCalls.push({ binding, node: current, path });
          }
        }
      }
    } else if (
      ts.isBinaryExpression(current) &&
      current.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      (ts.isPropertyAccessExpression(current.left) ||
        ts.isElementAccessExpression(current.left))
    ) {
      const receiver = getRootIdentifier(current.left);
      if (receiver) {
        const binding = bindingsByState.get(receiver.text);
        if (
          binding &&
          findLexicalDeclaration(
            receiver,
            binding.stateName,
            component,
            state,
          ) === binding.stateDeclaration
        ) {
          mutations.push({ binding, node: current, path });
        }
      }
    }

    ts.forEachChild(current, (child) => {
      const arm = getControlFlowArm(current, child);
      visit(
        child,
        arm === undefined ? path : [...path, [current, arm]],
      );
    });
  }
  visit(scope.body, []);

  const reportedBindings = new Set<ts.Identifier>();
  for (const mutation of mutations) {
    if (!consumeAnalysisWork(state)) return;
    if (reportedBindings.has(mutation.binding.stateDeclaration)) continue;
    let hasLaterSetter = false;
    for (const call of setterCalls) {
      if (!consumeAnalysisWork(state)) return;
      if (
        call.binding === mutation.binding &&
        call.node.getStart(sourceFile) > mutation.node.getStart(sourceFile) &&
        sameControlFlowPath(call.path, mutation.path)
      ) {
        hasLaterSetter = true;
        break;
      }
    }
    if (!hasLaterSetter) continue;

    reportFinding(
      state,
      "react-state-mutation",
      sourceFile,
      mutation.node,
      filePath,
      selectedCategories,
    );
    if (state.truncationReason !== null) return;
    reportedBindings.add(mutation.binding.stateDeclaration);
  }
}

function analyzeStateMutation(
  component: ts.FunctionLikeDeclaration,
  sourceFile: ts.SourceFile,
  filePath: string,
  selectedCategories: ReadonlySet<AnalysisCategory>,
  state: AnalysisState,
): void {
  if (!selectedCategories.has("functional")) return;
  const bindings = collectReactStateBindings(component);
  if (bindings.length === 0 || !component.body) return;

  function visitScopes(scope: ts.FunctionLikeDeclaration): void {
    if (state.truncationReason !== null || !scope.body) return;
    analyzeStateMutationScope(
      scope,
      component,
      bindings,
      sourceFile,
      filePath,
      selectedCategories,
      state,
    );
    if (state.truncationReason !== null || !ts.isBlock(scope.body)) return;

    function findNestedScopes(current: ts.Node): void {
      if (state.truncationReason !== null || !consumeAnalysisWork(state)) return;
      if (current !== scope.body && isFunctionLikeDeclaration(current)) {
        visitScopes(current);
        return;
      }
      ts.forEachChild(current, findNestedScopes);
    }
    findNestedScopes(scope.body);
  }
  visitScopes(component);
}

function isIdentifierDeclaration(node: ts.Identifier): boolean {
  const parent = node.parent;
  return (
    (ts.isVariableDeclaration(parent) && parent.name === node) ||
    (ts.isParameter(parent) && parent.name === node) ||
    (ts.isFunctionDeclaration(parent) && parent.name === node) ||
    (ts.isFunctionExpression(parent) && parent.name === node) ||
    (ts.isClassDeclaration(parent) && parent.name === node) ||
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.name === node) ||
    (ts.isMethodDeclaration(parent) && parent.name === node) ||
    (ts.isPropertyDeclaration(parent) && parent.name === node) ||
    (ts.isPropertySignature(parent) && parent.name === node) ||
    (ts.isMethodSignature(parent) && parent.name === node) ||
    (ts.isBindingElement(parent) &&
      (parent.propertyName === node || parent.name === node)) ||
    (ts.isLabeledStatement(parent) && parent.label === node) ||
    ((ts.isBreakStatement(parent) || ts.isContinueStatement(parent)) &&
      parent.label === node)
  );
}

function collectBindingIdentifiers(
  name: ts.BindingName,
  identifiers: Set<ts.Identifier>,
): void {
  if (ts.isIdentifier(name)) {
    identifiers.add(name);
    return;
  }
  for (const element of name.elements) {
    if (ts.isOmittedExpression(element)) continue;
    collectBindingIdentifiers(element.name, identifiers);
  }
}

function collectReactFunctionBindings(
  node: ts.FunctionLikeDeclaration,
  state: AnalysisState,
): { names: Set<string>; stableNames: Set<string> } | undefined {
  const names = new Set<string>();
  const stableNames = new Set<string>();
  for (const parameter of node.parameters) {
    for (const name of getBindingNames(parameter.name)) names.add(name);
  }
  if (!node.body || !ts.isBlock(node.body)) return { names, stableNames };

  for (const statement of node.body.statements) {
    if (!consumeAnalysisWork(state)) return undefined;
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      names.add(statement.name.text);
      continue;
    }
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      for (const name of getBindingNames(declaration.name)) names.add(name);
      const initializer = declaration.initializer
        ? unwrapExpression(declaration.initializer)
        : undefined;
      if (!initializer || !ts.isCallExpression(initializer)) continue;
      const hookName = getCalleeName(initializer.expression);
      if (
        hookName === "useState" &&
        ts.isArrayBindingPattern(declaration.name)
      ) {
        const setter = declaration.name.elements[1];
        if (setter && ts.isBindingElement(setter) && ts.isIdentifier(setter.name)) {
          stableNames.add(setter.name.text);
        }
      } else if (
        hookName === "useReducer" &&
        ts.isArrayBindingPattern(declaration.name)
      ) {
        const dispatch = declaration.name.elements[1];
        if (dispatch && ts.isBindingElement(dispatch) && ts.isIdentifier(dispatch.name)) {
          stableNames.add(dispatch.name.text);
        }
      } else if (hookName === "useRef" && ts.isIdentifier(declaration.name)) {
        stableNames.add(declaration.name.text);
      } else if (
        hookName === "useCallback" &&
        ts.isIdentifier(declaration.name) &&
        ts.isVariableDeclarationList(declaration.parent) &&
        (declaration.parent.flags & ts.NodeFlags.Const) !== 0
      ) {
        const dependencyArgument = initializer.arguments[1];
        const dependencies = dependencyArgument
          ? unwrapExpression(dependencyArgument)
          : undefined;
        if (
          dependencies &&
          ts.isArrayLiteralExpression(dependencies) &&
          dependencies.elements.length === 0
        ) {
          stableNames.add(declaration.name.text);
        }
      }
    }
  }
  return { names, stableNames };
}

function collectReferencedNames(
  node: ts.Node,
  knownBindings: ReadonlySet<string>,
  callback: ts.FunctionLikeDeclaration,
  state: AnalysisState,
): Set<string> | undefined {
  const references = new Set<string>();
  function visit(current: ts.Node, inTypePosition: boolean): void {
    if (state.truncationReason !== null || !consumeAnalysisWork(state)) return;
    const currentInTypePosition = inTypePosition || ts.isTypeNode(current);
    if (
      ts.isIdentifier(current) &&
      knownBindings.has(current.text) &&
      !isIdentifierDeclaration(current) &&
      !currentInTypePosition
    ) {
      const localDeclaration = findLexicalDeclaration(
        current,
        current.text,
        callback,
        state,
      );
      if (!localDeclaration && state.truncationReason === null) {
        references.add(current.text);
      }
    }
    ts.forEachChild(current, (child) =>
      visit(child, currentInTypePosition),
    );
  }
  visit(node, false);
  return state.truncationReason === null ? references : undefined;
}

function getDependencyName(expression: ts.Expression): string | undefined {
  let current = unwrapExpression(expression);
  while (
    ts.isPropertyAccessExpression(current) ||
    ts.isElementAccessExpression(current)
  ) {
    current = current.expression;
  }
  return ts.isIdentifier(current) ? current.text : undefined;
}

function analyzeEffectDependencies(
  call: ts.CallExpression,
  sourceFile: ts.SourceFile,
  filePath: string,
  selectedCategories: ReadonlySet<AnalysisCategory>,
  state: AnalysisState,
): void {
  const callbackArgument = call.arguments[0];
  const dependencyArgument = call.arguments[1];
  if (
    !selectedCategories.has("functional") ||
    getCalleeName(call.expression) !== "useEffect" ||
    !callbackArgument ||
    !dependencyArgument
  ) {
    return;
  }
  const callback = unwrapExpression(callbackArgument);
  const dependencies = unwrapExpression(dependencyArgument);
  if (
    (!ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback)) ||
    !ts.isArrayLiteralExpression(dependencies)
  ) {
    return;
  }

  const component = getEnclosingReactFunction(call, state);
  if (!component || state.truncationReason !== null) return;
  const componentBindings = collectReactFunctionBindings(component, state);
  if (!componentBindings || state.truncationReason !== null) return;

  const callbackReferences = collectReferencedNames(
    callback.body,
    componentBindings.names,
    callback,
    state,
  );
  if (!callbackReferences || state.truncationReason !== null) return;

  const dependencyNames = new Set<string>();
  for (const dependency of dependencies.elements) {
    if (ts.isExpression(dependency)) {
      const name = getDependencyName(dependency);
      if (name) dependencyNames.add(name);
    }
  }

  const missingDependency = [...callbackReferences].some(
    (name) =>
      !componentBindings.stableNames.has(name) &&
      !dependencyNames.has(name),
  );
  if (missingDependency) {
    reportFinding(
      state,
      "react-effect-deps",
      sourceFile,
      call,
      filePath,
      selectedCategories,
    );
  }
}

function isHookCall(node: ts.CallExpression): boolean {
  const name = getCalleeName(node.expression);
  return (
    name !== undefined &&
    (builtInHookNames.has(name) || /^use[A-Z]/.test(name))
  );
}

function isConditionalHookPosition(
  call: ts.CallExpression,
  functionNode: ts.FunctionLikeDeclaration,
  state: AnalysisState,
): boolean {
  let child: ts.Node = call;
  for (let parent = call.parent; parent && parent !== functionNode; parent = parent.parent) {
    if (!consumeAnalysisWork(state)) return true;
    if (
      ts.isWhileStatement(parent) ||
      ts.isDoStatement(parent) ||
      ts.isForStatement(parent) ||
      ts.isForInStatement(parent) ||
      ts.isForOfStatement(parent) ||
      ts.isConditionalExpression(parent) ||
      ts.isCaseClause(parent) ||
      ts.isDefaultClause(parent)
    ) {
      return true;
    }
    if (
      ts.isIfStatement(parent) &&
      child !== parent.expression
    ) {
      return true;
    }
    if (
      ts.isBinaryExpression(parent) &&
      child === parent.right &&
      (parent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
        parent.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
        parent.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)
    ) {
      return true;
    }
    if (ts.isBlock(parent) && parent !== functionNode.body) return true;
    child = parent;
  }
  return false;
}

function analyzeHookLocation(
  call: ts.CallExpression,
  sourceFile: ts.SourceFile,
  filePath: string,
  selectedCategories: ReadonlySet<AnalysisCategory>,
  state: AnalysisState,
): void {
  if (!selectedCategories.has("functional")) return;
  if (!isHookCall(call)) return;
  const enclosingFunction = getEnclosingReactFunction(call, state);
  if (state.truncationReason !== null) return;
  const conditionalPosition =
    enclosingFunction !== undefined &&
    isConditionalHookPosition(call, enclosingFunction, state);
  if (state.truncationReason !== null) return;
  if (
    !enclosingFunction ||
    conditionalPosition
  ) {
    reportFinding(
      state,
      "react-hooks-location",
      sourceFile,
      call,
      filePath,
      selectedCategories,
    );
  }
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

function hasMeaningfulCatchStatements(
  node: ts.CatchClause,
  state: AnalysisState,
): boolean | undefined {
  for (const statement of node.block.statements) {
    if (!consumeAnalysisWork(state)) return undefined;
    if (!ts.isEmptyStatement(statement)) return true;
  }
  return false;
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
  const controlLabelIndex = selectedCategories.has("accessibility")
    ? buildControlLabelIndex(sourceFile, state)
    : undefined;
  if (state.truncationReason !== null) return;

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

    if (ts.isCatchClause(node) && selectedCategories.has("quality")) {
      const hasMeaningfulStatements = hasMeaningfulCatchStatements(node, state);
      if (hasMeaningfulStatements === undefined) return;
      if (!hasMeaningfulStatements) {
        reportFinding(
          state,
          "no-empty-catch",
          sourceFile,
          node.block,
          file.path,
          selectedCategories,
        );
      }
    }

    if (state.truncationReason !== null) return;

    if (ts.isCallExpression(node) && isUnsafeEval(node.expression)) {
      reportFinding(state, "no-eval", sourceFile, node, file.path, selectedCategories);
    }

    if (ts.isCallExpression(node)) {
      analyzeEffectDependencies(
        node,
        sourceFile,
        file.path,
        selectedCategories,
        state,
      );
      if (state.truncationReason !== null) return;
      analyzeHookLocation(
        node,
        sourceFile,
        file.path,
        selectedCategories,
        state,
      );
      if (state.truncationReason !== null) return;
    }

    if (ts.isCallExpression(node) && isMapCall(node)) {
      const callback = node.arguments[0];
      if (callback && ts.isExpression(callback)) {
        for (const returned of getCallbackReturnExpressions(callback)) {
          for (const root of getJsxRoots(returned)) {
            if (!hasExplicitKey(root)) {
              reportFinding(
                state,
                "react-list-key",
                sourceFile,
                root,
                file.path,
                selectedCategories,
              );
              if (state.truncationReason !== null) return;
            }
          }
        }
      }
    }

    if (state.truncationReason !== null) return;

    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      for (const property of node.attributes.properties) {
        if (!ts.isJsxAttribute(property)) continue;
        const invocation = getEventHandlerInvocation(property);
        if (invocation) {
          reportFinding(
            state,
            "react-event-handler-shape",
            sourceFile,
            invocation,
            file.path,
            selectedCategories,
          );
          if (state.truncationReason !== null) return;
        }
      }

      const tagName = node.tagName;
      if (
        ts.isIdentifier(tagName) &&
        tagName.text === "button" &&
        selectedCategories.has("accessibility")
      ) {
        const nameState = getButtonNameState(node, state);
        if (state.truncationReason !== null) return;
        if (nameState === "unnamed") {
          reportFinding(
            state,
            "jsx-button-name",
            sourceFile,
            node,
            file.path,
            selectedCategories,
          );
        }
      }

      if (state.truncationReason !== null) return;

      if (
        controlLabelIndex &&
        ts.isIdentifier(tagName) &&
        ["input", "select", "textarea"].includes(tagName.text)
      ) {
        const nameState = getControlNameState(node, controlLabelIndex, state);
        if (state.truncationReason !== null) return;
        if (nameState === "unnamed") {
          reportFinding(
            state,
            "jsx-control-label",
            sourceFile,
            node,
            file.path,
            selectedCategories,
          );
        }
      }

      if (state.truncationReason !== null) return;

      if (ts.isIdentifier(tagName) && tagName.text === "img") {
        const hasSpread = node.attributes.properties.some(ts.isJsxSpreadAttribute);
        if (!getAttribute(node.attributes, "alt") && !hasSpread) {
          reportFinding(state, "img-alt", sourceFile, node, file.path, selectedCategories);
        }
      }

      if (state.truncationReason !== null) return;

      if (ts.isIdentifier(tagName) && tagName.text === "a") {
        const spreadIndex = getLastSpreadIndex(node.attributes.properties);
        const attributesAfterSpread = node.attributes.properties.slice(spreadIndex + 1);
        const targetAttribute =
          spreadIndex === -1
            ? getAttribute(node.attributes, "target")
            : getLastAttribute(attributesAfterSpread, "target");
        const target = getStaticString(targetAttribute);
        if (target === "_blank") {
          const relAttribute =
            spreadIndex === -1
              ? getAttribute(node.attributes, "rel")
              : getLastAttribute(attributesAfterSpread, "rel");
          const rel = getStaticString(relAttribute);
          const definitelyUnsafe =
            rel !== undefined
              ? !hasSafeRelValue(rel)
              : spreadIndex === -1 && relAttribute === undefined;
          if (definitelyUnsafe) {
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

    if (
      state.truncationReason === null &&
      selectedCategories.has("functional") &&
      isFunctionLikeDeclaration(node) &&
      isReactFunction(node, state)
    ) {
      if (state.truncationReason === null) {
        analyzeStateMutation(
          node,
          sourceFile,
          file.path,
          selectedCategories,
          state,
        );
      }
    }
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
    reactFunctionCache: new Map(),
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
