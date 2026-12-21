import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import ts from "typescript";
import { createApp } from "../src/app.js";
import type { AnalysisLimits } from "../src/analysis/limits.js";
import { readAnalysisLimits } from "../src/analysis/limits.js";

const defaultLimits: AnalysisLimits = {
  maxFindings: 1_000,
  maxAnalysisWork: 1_000_000,
};

async function withServer(
  callback: (baseUrl: string) => Promise<void>,
  limits: AnalysisLimits = defaultLimits,
): Promise<void> {
  const server = createApp(limits).listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const address = server.address() as AddressInfo;
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

async function postAnalysis(baseUrl: string, payload: unknown) {
  return fetch(`${baseUrl}/analyze`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
}

test("POST /analyze reports JSX accessibility and security findings with locations", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        {
          path: "src/View.tsx",
          content: [
            "export function View() {",
            '  return <><img src="/logo.svg" /><a href="/docs" target="_blank">Docs</a></>;',
            "}",
          ].join("\n"),
        },
      ],
      categories: ["accessibility", "security"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalFiles, 1);
    assert.equal(result.summary.filesAnalyzed, 1);
    assert.equal(result.summary.totalIssues, 2);
    assert.equal(result.analysisStatus, "complete");
    assert.equal(result.truncationReason, null);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "img-alt", line: 2 },
        { ruleId: "target-blank-rel", line: 2 },
      ],
    );
    assert.equal(result.findings[0].filePath, "src/View.tsx");
    assert.equal(result.findings[0].severity, "medium");
    assert.match(result.findings[0].suggestedFix, /alt/);
    assert.ok(result.findings[0].id);
  });
});

test("jsx-button-name reports native buttons with no detectable accessible name", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/ButtonNames.tsx",
        content: [
          "const Empty = () => <button />;",
          "const EventOnly = () => <button onClick={handleClick}></button>;",
          "const IconOnly = () => <button><Icon /></button>;",
          "const MissingImageAlt = () => <button><img /></button>;",
          'const EmptyImageAlt = () => <button><img alt=\"\" /></button>;',
          'const EmptyLabel = () => <button aria-label=\"\" />;',
          'const WhitespaceLabel = () => <button aria-label={\"   \"} />;',
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "complete");
    assert.equal(result.truncationReason, null);
    assert.equal(result.summary.totalIssues, 8);
    assert.deepEqual(
      result.findings.map((finding: {
        ruleId: string;
        category: string;
        severity: string;
        filePath: string;
        line: number;
      }) => ({
        ruleId: finding.ruleId,
        category: finding.category,
        severity: finding.severity,
        filePath: finding.filePath,
        line: finding.line,
      })),
      [
        { ruleId: "jsx-button-name", category: "accessibility", severity: "medium", filePath: "src/ButtonNames.tsx", line: 1 },
        { ruleId: "jsx-button-name", category: "accessibility", severity: "medium", filePath: "src/ButtonNames.tsx", line: 2 },
        { ruleId: "jsx-button-name", category: "accessibility", severity: "medium", filePath: "src/ButtonNames.tsx", line: 3 },
        { ruleId: "jsx-button-name", category: "accessibility", severity: "medium", filePath: "src/ButtonNames.tsx", line: 4 },
        { ruleId: "img-alt", category: "accessibility", severity: "medium", filePath: "src/ButtonNames.tsx", line: 4 },
        { ruleId: "jsx-button-name", category: "accessibility", severity: "medium", filePath: "src/ButtonNames.tsx", line: 5 },
        { ruleId: "jsx-button-name", category: "accessibility", severity: "medium", filePath: "src/ButtonNames.tsx", line: 6 },
        { ruleId: "jsx-button-name", category: "accessibility", severity: "medium", filePath: "src/ButtonNames.tsx", line: 7 },
      ],
    );
  });
});

test("jsx-button-name accepts text, nested text, static naming attributes, and string expressions", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/NamedButtons.jsx",
        content: [
          "<button>Save</button>",
          "<button><span>Submit form</span></button>",
          '<button aria-label="Close dialog" />',
          '<button aria-labelledby="close-label" />',
          '<button title="Close dialog" />',
          "<button>{'Delete'}</button>",
          '<button><img alt="Profile photo" /></button>',
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 0);
    assert.deepEqual(result.findings, []);
  });
});

test("jsx-button-name handles dynamic children, spreads, and custom components conservatively", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/UncertainButtons.tsx",
        content: [
          "<button>{label}</button>",
          "<button aria-label={label} />",
          "<button><img alt={photoAlt} /></button>",
          "<button><img {...imageProps} /></button>",
          "<button {...props} />",
          "<Button />",
          "<IconButton>Delete</IconButton>",
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 0);
    assert.deepEqual(result.findings, []);
  });
});

test("jsx-button-name preserves finding counts and locations across multiple buttons", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/MixedButtons.tsx",
        content: [
          "<button>Save</button>",
          "<button />",
          "<button aria-label=\"Close\" />",
          "<button><Icon /></button>",
        ].join("\n"),
      }, {
        path: "src/SecondButtonFile.jsx",
        content: "<button></button>\n<img src=\"logo.svg\" />",
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 4);
    assert.deepEqual(
      result.findings.map((finding: {
        ruleId: string;
        filePath: string;
        line: number;
      }) => ({
        ruleId: finding.ruleId,
        filePath: finding.filePath,
        line: finding.line,
      })),
      [
        { ruleId: "jsx-button-name", filePath: "src/MixedButtons.tsx", line: 2 },
        { ruleId: "jsx-button-name", filePath: "src/MixedButtons.tsx", line: 4 },
        { ruleId: "jsx-button-name", filePath: "src/SecondButtonFile.jsx", line: 1 },
        { ruleId: "img-alt", filePath: "src/SecondButtonFile.jsx", line: 2 },
      ],
    );
  });
});

test("jsx-control-label reports native unlabelled controls and preserves metadata", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/UnlabelledControls.tsx",
        content: [
          "<input />",
          "<select />",
          "<textarea />",
          '<input aria-label="Email" />',
          '<input aria-label="   " />',
          '<input aria-labelledby="email-label" />',
          '<input title="Email address" />',
          '<input type="hidden" />',
          "<input type={inputType} />",
          "<Input />",
          "<Select />",
          "<TextArea />",
          "<form.input />",
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "complete");
    assert.equal(result.summary.totalIssues, 4);
    assert.deepEqual(
      result.findings.map((finding: {
        ruleId: string;
        title: string;
        category: string;
        severity: string;
        filePath: string;
        line: number;
      }) => ({
        ruleId: finding.ruleId,
        title: finding.title,
        category: finding.category,
        severity: finding.severity,
        filePath: finding.filePath,
        line: finding.line,
      })),
      [1, 2, 3, 5].map((line) => ({
        ruleId: "jsx-control-label",
        title: "Form control has no detectable accessible label",
        category: "accessibility",
        severity: "medium",
        filePath: "src/UnlabelledControls.tsx",
        line,
      })),
    );
    assert.match(result.findings[0].description, /accessible naming attribute/);
    assert.match(result.findings[0].suggestedFix, /<label>/);
  });
});

test("jsx-control-label recognizes native names for button and image inputs", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/NativeInputNames.tsx",
        content: [
          '<input type="submit" value="Send" />',
          '<input type="reset" value="Clear" />',
          '<input type="button" value="Open" />',
          '<input type="image" alt="Search" />',
          '<input type="submit" value="" />',
          '<input type="submit" value="   " />',
          '<input type="reset" value="" />',
          '<input type="reset" value="   " />',
          '<input type="button" value="" />',
          '<input type="button" value="   " />',
          '<input type="image" alt="" />',
          '<input type="image" alt="   " />',
          "<input type=\"submit\" value={submitValue} />",
          "<input type=\"image\" alt={imageAlt} />",
          '<label htmlFor="with-label">Continue</label>',
          '<input id="with-label" type="submit" value="" />',
          '<input type="reset" value="" aria-label="Reset control" />',
          '<input type="image" alt="" aria-labelledby="image-label" />',
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 8);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [5, 6, 7, 8, 9, 10, 11, 12].map((line) => ({
        ruleId: "jsx-control-label",
        line,
      })),
    );
  });
});

test("jsx-control-label resolves explicit labels before and after controls", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/ExplicitLabels.tsx",
        content: [
          '<label htmlFor="first">First name</label>',
          '<input id="first" />',
          '<input id="last" />',
          '<label htmlFor="last">Last name</label>',
          '<label htmlFor="not-present">Other field</label>',
          '<input id="duplicate" />',
          '<div id="duplicate" />',
          '<label htmlFor="duplicate">Ambiguous label</label>',
          '<input id="unmatched" />',
          '<label htmlFor="second">Second field</label>',
          '<input id="second" />',
          '<input id="duplicate-without-label" />',
          '<input id="duplicate-without-label" />',
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 3);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "jsx-control-label", line: 9 },
        { ruleId: "jsx-control-label", line: 12 },
        { ruleId: "jsx-control-label", line: 13 },
      ],
    );
  });
});

test("jsx-control-label accepts meaningful wrapping labels and rejects empty or icon-only labels", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/WrappingLabels.tsx",
        content: [
          "<label>Email address <input /></label>",
          "<label><input /></label>",
          "<label><Icon /><input /></label>",
          "<label>{label}<input /></label>",
          "<label>{'Phone number'}<input /></label>",
          '<label><img alt="Account name" /><input /></label>',
          "<label><span {...labelProps} /><input /></label>",
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 2);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "jsx-control-label", line: 2 },
        { ruleId: "jsx-control-label", line: 3 },
      ],
    );
  });
});

test("jsx-control-label handles dynamic associations, spreads, and ambiguous inputs conservatively", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/UncertainLabels.tsx",
        content: [
          "<input {...props} />",
          "<select aria-label={label} />",
          "<textarea id={controlId} />",
          "<input type={inputType} />",
          '<input id="dynamic-label" />',
          '<label htmlFor="dynamic-label">{label}</label>',
          '<input id="dynamic-id" />',
          "<label htmlFor={targetId}>Dynamic label target</label>",
          "<input id={possibleTargetId} />",
          '<input id="plain-unmatched" />',
          '<input aria-labelledby="   " />',
          '<input title="" />',
          '<input type="text" aria-label="Named" />',
          '<input aria-labelledby={labelId} />',
          "<input title={dynamicTitle} />",
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 4);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "jsx-control-label", line: 7 },
        { ruleId: "jsx-control-label", line: 10 },
        { ruleId: "jsx-control-label", line: 11 },
        { ruleId: "jsx-control-label", line: 12 },
      ],
    );
  });
});

test("jsx-control-label does not let a dynamic htmlFor suppress unrelated controls", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/DynamicLabelTargets.tsx",
        content: [
          "<label htmlFor={fieldId}>Field name</label>",
          '<input id="email" />',
          '<input id="search" />',
          "<textarea />",
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 3);
    assert.deepEqual(
      result.findings.map((finding: {
        ruleId: string;
        filePath: string;
        line: number;
      }) => ({
        ruleId: finding.ruleId,
        filePath: finding.filePath,
        line: finding.line,
      })),
      [2, 3, 4].map((line) => ({
        ruleId: "jsx-control-label",
        filePath: "src/DynamicLabelTargets.tsx",
        line,
      })),
    );
  });
});

test("jsx-control-label coexists with button and image accessibility rules", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/AccessibilityCoexistence.tsx",
        content: [
          "<button />",
          "<input />",
          '<img src="/logo.svg" />',
          "<button>Save</button>",
          '<input aria-label="Search" />',
        ].join("\n"),
      }],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 3);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "jsx-button-name", line: 1 },
        { ruleId: "jsx-control-label", line: 2 },
        { ruleId: "img-alt", line: 3 },
      ],
    );
  });
});

test("POST /analyze detects console.log, debugger, eval, and dangerouslySetInnerHTML", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        {
          path: "src/Unsafe.tsx",
          content: [
            "console.log('debug');",
            "debugger;",
            "eval(userInput);",
            "const Unsafe = () => <div dangerouslySetInnerHTML={{ __html: value }} />;",
          ].join("\n"),
        },
      ],
      categories: ["quality", "security"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string }) => finding.ruleId).sort(),
      [
        "no-console-log",
        "no-debugger",
        "no-eval",
        "react-dangerously-set-inner-html",
      ].sort(),
    );
    assert.deepEqual(result.summary.severityCounts, {
      critical: 1,
      high: 1,
      medium: 1,
      low: 1,
    });
    assert.equal(new Set(result.findings.map((finding: { id: string }) => finding.id)).size, 4);
  });
});

test("POST /analyze ignores comments and strings and returns no findings for clean code", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        {
          path: "src/Clean.tsx",
          content: [
            "// console.log('not executable code')",
            'const note = "debugger; eval(input)";',
            'const View = () => <><img alt="Logo" src="/logo.svg" /><a target="_blank" rel="noopener noreferrer" href="/docs">Docs</a></>;',
            "export { note, View };",
          ].join("\n"),
        },
      ],
      categories: ["quality", "security", "accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalIssues, 0);
    assert.deepEqual(result.findings, []);
  });
});

test("POST /analyze scans multiple files and filters by selected categories", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        {
          path: "src/View.tsx",
          content: 'console.log("debug"); const View = () => <img src="/logo.svg" />;',
        },
        { path: "src/logic.ts", content: "debugger;" },
      ],
      categories: ["accessibility"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalFiles, 2);
    assert.equal(result.summary.filesAnalyzed, 2);
    assert.deepEqual(result.findings.map((finding: { ruleId: string }) => finding.ruleId), [
      "img-alt",
    ]);
  });
});

test("no-empty-catch reports empty, comment-only, and whitespace-only catch blocks", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/EmptyCatch.ts",
        content: [
          "try {",
          "  performOperation();",
          "} catch (error) {}",
          "try { performOperation(); } catch (caught) {",
          "  // Ignore error",
          "}",
          "try { performOperation(); } catch {",
          "  // Nothing here",
          "}",
          "try { performOperation(); } catch (error) {",
          "  ",
          "}",
        ].join("\n"),
      }],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: {
        ruleId: string;
        category: string;
        severity: string;
        line: number;
      }) => ({
        ruleId: finding.ruleId,
        category: finding.category,
        severity: finding.severity,
        line: finding.line,
      })),
      [
        { ruleId: "no-empty-catch", category: "quality", severity: "low", line: 3 },
        { ruleId: "no-empty-catch", category: "quality", severity: "low", line: 4 },
        { ruleId: "no-empty-catch", category: "quality", severity: "low", line: 7 },
        { ruleId: "no-empty-catch", category: "quality", severity: "low", line: 10 },
      ],
    );
  });
});

test("no-empty-catch reports catch clauses across supported JavaScript and TypeScript extensions", async () => {
  await withServer(async (baseUrl) => {
    const extensions = [".js", ".mjs", ".cjs", ".ts", ".mts", ".cts"];
    const response = await postAnalysis(baseUrl, {
      files: extensions.map((extension) => ({
        path: `src/EmptyCatch${extension}`,
        content: "try { performOperation(); } catch { /* ignored */ }",
      })),
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; filePath: string; line: number }) => ({
        ruleId: finding.ruleId,
        filePath: finding.filePath,
        line: finding.line,
      })),
      extensions.map((extension) => ({
        ruleId: "no-empty-catch",
        filePath: `src/EmptyCatch${extension}`,
        line: 1,
      })),
    );
  });
});

test("no-empty-catch ignores catch blocks containing executable statements", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/HandledCatch.ts",
        content: [
          "function recover() {",
          "  try { performOperation(); } catch (error) { console.error(error); }",
          "  try { performOperation(); } catch (error) { throw error; }",
          "  try { performOperation(); } catch (error) { return fallback; }",
          "  try { performOperation(); } catch (error) { const recovered = recoverValue(error); }",
          "  try { performOperation(); } catch (error) { if (isExpected(error)) recover(); }",
          "  try { performOperation(); } catch (error) { log(error); return fallback; }",
          "}",
        ].join("\n"),
      }],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).findings, []);
  });
});

test("no-empty-catch treats explicit empty statements as no-op handlers", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/EmptyStatements.ts",
        content: [
          "try { performOperation(); } catch (error) { ; }",
          "try { performOperation(); } catch (error) { ; ; }",
        ].join("\n"),
      }],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "no-empty-catch", line: 1 },
        { ruleId: "no-empty-catch", line: 2 },
      ],
    );
  });
});

test("no-empty-catch obeys category filtering and preserves source finding order", async () => {
  await withServer(async (baseUrl) => {
    const payload = {
      files: [{
        path: "src/OrderedFindings.ts",
        content: [
          "try { performOperation(); } catch { }",
          "console.log('existing rule');",
          "try { performOperation(); } catch { /* ignored */ }",
        ].join("\n"),
      }],
      categories: ["quality"],
    };
    const response = await postAnalysis(baseUrl, payload);

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "no-empty-catch", line: 1 },
        { ruleId: "no-console-log", line: 2 },
        { ruleId: "no-empty-catch", line: 3 },
      ],
    );

    const filteredResponse = await postAnalysis(baseUrl, {
      ...payload,
      categories: ["functional"],
    });
    assert.deepEqual((await filteredResponse.json()).findings, []);
  });
});

test("no-empty-catch respects finding-limit truncation", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/TruncatedCatch.ts",
        content: "try { run(); } catch {} \ntry { runAgain(); } catch {}",
      }],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "truncated");
    assert.equal(result.truncationReason, "finding_limit");
    assert.equal(result.summary.totalIssues, 1);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [{ ruleId: "no-empty-catch", line: 1 }],
    );
  }, { maxFindings: 1, maxAnalysisWork: 10_000 });
});

test("no-empty-catch truncates inside catch statement inspection at the work budget", async () => {
  const filePath = "src/BudgetedCatch.ts";
  const content = "try {} catch { ; ; ; }";
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    ts.LanguageVariant.Standard,
    content,
  );
  let scannedTokens = 0;
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) scannedTokens += 1;

  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  let astNodesThroughCatch = 0;
  let reachedCatchClause = false;
  let catchStatementCount = 0;
  function countThroughCatchClause(node: ts.Node): void {
    if (reachedCatchClause) return;
    astNodesThroughCatch += 1;
    if (ts.isCatchClause(node)) {
      reachedCatchClause = true;
      catchStatementCount = node.block.statements.length;
      return;
    }
    ts.forEachChild(node, countThroughCatchClause);
  }
  countThroughCatchClause(sourceFile);
  assert.equal(reachedCatchClause, true);
  assert.equal(catchStatementCount, 3);

  const workUnitsBeforeCatchInspection = scannedTokens + astNodesThroughCatch;
  const catchStatementsAllowedByBudget = 2;

  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: filePath,
        content,
      }],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "truncated");
    assert.equal(result.truncationReason, "work_budget");
    assert.equal(result.summary.totalIssues, 0);
    assert.deepEqual(result.findings, []);
  }, {
    maxFindings: 100,
    maxAnalysisWork: workUnitsBeforeCatchInspection + catchStatementsAllowedByBudget,
  });
});

test("react-list-key reports JSX roots returned by map callbacks", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/Lists.tsx",
        content: [
          "const first = users.map(user => (",
          "  <div>{user.name}</div>",
          "));",
          "const second = products.map(product => <ProductCard product={product} />);",
          "users.map(user => {",
          "  return <UserCard user={user} />;",
          "});",
          "items.map(item => item.visible ? <li>{item.name}</li> : null);",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "react-list-key", line: 2 },
        { ruleId: "react-list-key", line: 4 },
        { ruleId: "react-list-key", line: 6 },
        { ruleId: "react-list-key", line: 8 },
      ],
    );
    assert.equal(result.findings[0].title, "Missing React list key");
    assert.equal(result.findings[0].severity, "medium");
    assert.match(result.findings[0].suggestedFix, /stable key/);
  });
});

test("react-list-key accepts explicit keys on elements and components", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/Keyed.tsx",
        content: [
          "users.map(user => <UserCard key={user.id} user={user} />);",
          "users.map(user => <div key={user.email}>{user.name}</div>);",
          "users.map(user => <React.Fragment key={user.id}><span>{user.name}</span></React.Fragment>);",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(result.findings, []);
  });
});

test("React JSX rules treat spread-supplied attributes as unknown", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/SpreadAttributes.tsx",
        content: [
          "const rows = items.map(item => <li {...item.props}>{item.name}</li>); items.map(function(item) { return (<li {...(item.props satisfies Props)} />); });",
          "const image = <img {...(imageProps as ImageProps)} />;",
          '<a href="/one" target="_blank" {...linkProps}>One</a>;',
          '<a {...linkProps} href="/two" target="_blank">Two</a>;',
          '<a {...linkProps} href="/three" target="_blank" rel="noopener">Three</a>;',
          '<a {...linkProps} href="/four" target="_blank" rel="external">Four</a>;',
          '<a href="/five" target="_blank" rel={"noopener" as const}>Five</a>;',
        ].join("\n"),
      }],
      categories: ["functional", "accessibility", "security"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [{ ruleId: "target-blank-rel", line: 6 }],
    );
  });
});

test("react-list-key reports shorthand fragments and every root in returned arrays", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/Fragments.tsx",
        content: [
          "users.map(user => (<>",
          "  <span>{user.name}</span>",
          "</>));",
          "items.map(item => [<i>{item.a}</i>, <b>{item.b}</b>]);",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { line: number }) => finding.line),
      [1, 4, 4],
    );
  });
});

test("react-list-key ignores non-JSX map callbacks and ordinary iteration", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/NonReact.tsx",
        content: [
          "const names = users.map(user => user.name);",
          "users.forEach(user => console.log(user));",
          "users.map(user => renderUser(user));",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).findings, []);
  });
});

test("React JSX rules work in JavaScript JSX and TypeScript JSX files", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        {
          path: "src/List.jsx",
          content: "users.map(user => <UserCard onClick={save(user)} />);",
        },
        {
          path: "src/List.tsx",
          content: "users.map((user: User) => <UserCard onClick={save(user)} />);",
        },
      ],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; filePath: string }) => ({
        ruleId: finding.ruleId,
        filePath: finding.filePath,
      })),
      [
        { ruleId: "react-list-key", filePath: "src/List.jsx" },
        { ruleId: "react-event-handler-shape", filePath: "src/List.jsx" },
        { ruleId: "react-list-key", filePath: "src/List.tsx" },
        { ruleId: "react-event-handler-shape", filePath: "src/List.tsx" },
      ],
    );
  });
});

test("react-event-handler-shape detects direct calls on common event attributes", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/Handlers.tsx",
        content: [
          "<button onClick={saveData()} />;",
          "<input onChange={(handleChange())} />;",
          "<form onSubmit={(submitForm() as any)} />;",
          "<button onBlur={onBlur()} onFocus={onFocus()} />;",
          "<button onKeyDown={onKeyDown()} onKeyUp={onKeyUp()} />;",
          "<div onMouseEnter={enter()} onMouseLeave={leave()} />;",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.findings.length, 9);
    assert.ok(result.findings.every(
      (finding: { ruleId: string; severity: string }) =>
        finding.ruleId === "react-event-handler-shape" &&
        finding.severity === "medium",
    ));
    assert.deepEqual(
      result.findings.map((finding: { line: number }) => finding.line),
      [1, 2, 3, 4, 4, 5, 5, 6, 6],
    );
  });
});

test("react-event-handler-shape ignores references, callbacks, and non-event calls", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/Handlers.tsx",
        content: [
          "<button onClick={saveData} />;",
          "<button onClick={() => saveData()} />;",
          "<button onClick={function () { saveData(); }} />;",
          "<button onClick={() => submitForm(user.id)} />;",
          "<Widget renderContent={getContent()} />;",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).findings, []);
  });
});

test("react-event-handler-shape documents calls that may return callbacks", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/Factory.tsx",
        content: "<button onClick={createHandler()} />;",
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.findings.length, 1);
    assert.equal(result.findings[0].ruleId, "react-event-handler-shape");
    assert.match(result.findings[0].description, /Some functions intentionally return callbacks/);
  });
});

test("React rules report their AST locations and obey selected categories", async () => {
  await withServer(async (baseUrl) => {
    const payload = {
      files: [{
        path: "src/Combined.tsx",
        content: [
          "const rows = items.map(item => <button onClick={save(item)}>{item.name}</button>);",
        ].join("\n"),
      }],
      categories: ["functional", "quality"],
    };
    const response = await postAnalysis(baseUrl, payload);

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "react-list-key", line: 1 },
        { ruleId: "react-event-handler-shape", line: 1 },
      ],
    );

    const filteredResponse = await postAnalysis(baseUrl, {
      ...payload,
      categories: ["quality"],
    });
    assert.deepEqual((await filteredResponse.json()).findings, []);
  });
});

test("React rules preserve multiple-file reporting and finding-limit truncation", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        { path: "src/First.jsx", content: "items.map(item => <li>{item.name}</li>);" },
        { path: "src/Second.tsx", content: "<button onClick={save()} />;" },
      ],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.summary.totalFiles, 2);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; filePath: string }) => ({
        ruleId: finding.ruleId,
        filePath: finding.filePath,
      })),
      [
        { ruleId: "react-list-key", filePath: "src/First.jsx" },
        { ruleId: "react-event-handler-shape", filePath: "src/Second.tsx" },
      ],
    );
  }, { maxFindings: 1_000, maxAnalysisWork: 1_000_000 });

  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/Truncated.tsx",
        content: [
          "items.map(item => <li>{item.name}</li>);",
          "<button onClick={save()} />;",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "truncated");
    assert.equal(result.truncationReason, "finding_limit");
    assert.equal(result.summary.totalIssues, 1);
    assert.equal(result.findings[0].ruleId, "react-list-key");
  }, { maxFindings: 1, maxAnalysisWork: 1_000 });
});

test("React list-key rule follows parser recovery for malformed JSX source", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/Malformed.tsx",
        content: "items.map(item => <li>{item.name}</li>",
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "complete");
    assert.equal(result.findings.length, 1);
    assert.equal(result.findings[0].ruleId, "react-list-key");
  });
});

test("react-state-mutation matches direct mutations to their useState setter", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/StateMutation.tsx",
        content: [
          "import { useState } from 'react';",
          "export function StateMutation() {",
          "  const [users, setUsers] = useState([]);",
          "  const [user, setUser] = useState({ name: 'Alex' });",
          "  const [items, setItems] = useState([]);",
          "  function addUser(user) {",
          "    users.push(user);",
          "    setUsers(users);",
          "  }",
          "  function renameUser() {",
          "    user.name = 'Sam';",
          "    setUser(user);",
          "  }",
          "  const removeFirst = () => {",
          "    items.splice(0, 1);",
          "    setItems(items);",
          "  };",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: {
        ruleId: string;
        severity: string;
        line: number;
      }) => ({
        ruleId: finding.ruleId,
        severity: finding.severity,
        line: finding.line,
      })),
      [
        { ruleId: "react-state-mutation", severity: "high", line: 7 },
        { ruleId: "react-state-mutation", severity: "high", line: 11 },
        { ruleId: "react-state-mutation", severity: "high", line: 15 },
      ],
    );
    assert.equal(result.findings[0].category, "functional");
    assert.match(result.findings[0].suggestedFix, /new array or object/);
  });
});

test("react-state-mutation ignores unpaired, immutable, local, and mismatched updates", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/ImmutableState.tsx",
        content: [
          "function StateExamples() {",
          "  const [users, setUsers] = useState([]);",
          "  const [user, setUser] = useState({ name: 'Alex' });",
          "  function mutateWithoutSetter() { users.push('A'); }",
          "  function immutableArray() { setUsers(previous => [...previous, 'A']); }",
          "  function immutableObject() { setUser(previous => ({ ...previous, name: 'Sam' })); }",
          "  function mutateLocal() { const values = []; values.push('A'); setUsers(values); }",
          "  function wrongSetter() { users.push('B'); setUser(users); }",
          "  function unrelatedStateApi() { const [values, setValues] = service.useState([]); values.push('C'); setValues(values); }",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).findings, []);
  });
});

test("react-state-mutation respects lexical shadows and branch association", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/StateScopes.tsx",
        content: [
          "function StateScopes({ first, second }) {",
          "  const [items, setItems] = useState([]);",
          "  {",
          "    const items = [];",
          "    const setItems = () => {};",
          "    items.push('both shadowed');",
          "    setItems(items);",
          "  }",
          "  {",
          "    const items = [];",
          "    items.push('state shadowed');",
          "    setItems(items);",
          "  }",
          "  {",
          "    const setItems = () => {};",
          "    items.push('setter shadowed');",
          "    setItems(items);",
          "  }",
          "  {",
          "    const items = [];",
          "    items.push('unrelated local');",
          "    setItems(items);",
          "  }",
          "  if (first) items.push('first branch');",
          "  if (second) setItems(items);",
          "  if (first) {",
          "    items.push('same branch');",
          "    setItems(items);",
          "  }",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [{ ruleId: "react-state-mutation", line: 27 }],
    );
  });
});

test("react-state-mutation reports finding-limit truncation accurately", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/StateLimit.tsx",
        content: [
          "function StateLimit() {",
          "  const [first, setFirst] = useState([]);",
          "  const [second, setSecond] = useState([]);",
          "  first.push(1);",
          "  setFirst(first);",
          "  second.push(2);",
          "  setSecond(second);",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "truncated");
    assert.equal(result.truncationReason, "finding_limit");
    assert.equal(result.summary.totalIssues, 1);
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [{ ruleId: "react-state-mutation", line: 4 }],
    );
  }, { maxFindings: 1, maxAnalysisWork: 10_000 });
});

test("react-effect-deps reports omitted component props and state with precise locations", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/EffectDeps.tsx",
        content: [
          "const moduleLimit = 5;",
          "function UserProfile({ userId, locale }) {",
          "  const [user, setUser] = useState(null);",
          "  useEffect(() => { fetchUser(userId, locale); }, []);",
          "  useEffect(() => { fetchUser(userId); }, [userId]);",
          "  useEffect(() => { const localValue = 1; consume(localValue); }, []);",
          "  useEffect(() => { consume(moduleLimit); }, []);",
          "  useEffect(() => { fetchUser(userId); });",
          "  useEffect(() => { consume(user); }, []);",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: {
        ruleId: string;
        severity: string;
        line: number;
      }) => ({
        ruleId: finding.ruleId,
        severity: finding.severity,
        line: finding.line,
      })),
      [
        { ruleId: "react-effect-deps", severity: "medium", line: 4 },
        { ruleId: "react-effect-deps", severity: "medium", line: 9 },
      ],
    );
    assert.match(result.findings[0].description, /Verify whether the value should be included/);
  });
});

test("react-effect-deps ignores shadowed locals, property names, and complete dependencies", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/EffectDepsSafe.tsx",
        content: [
          "function UserProfile({ userId }) {",
          "  useEffect(() => { const userId = getLocalId(); consume(userId); }, []);",
          "  useEffect(() => { const value = { userId: 1 }; consume(value.userId); }, []);",
          "  useEffect(() => { fetchUser(userId); }, [userId]);",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).findings, []);
  });
});

test("react-effect-deps keeps nested callback scopes independent", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/NestedEffectScopes.tsx",
        content: [
          "function NestedEffectScopes({ userId, token, requestId }) {",
          "  useEffect(() => {",
          "    register(() => { const userId = localUser(); consume(userId); });",
          "    register((token) => consume(token));",
          "    register(() => { const requestId = localRequest(); consume(requestId); });",
          "    consume(userId);",
          "    consume(token);",
          "  }, []);",
          "  useEffect(() => {",
          "    register(() => { const token = localToken(); consume(token); });",
          "  }, []);",
          "  useEffect(() => { const localValue = 1; consume(localValue); }, []);",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [{ ruleId: "react-effect-deps", line: 2 }],
    );
  });
});

test("react-effect-deps treats only empty-dependency useCallback bindings as stable", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/CallbackStability.tsx",
        content: [
          "function CallbackStability({ value }) {",
          "  const stable = useCallback(() => consume('fixed'), []);",
          "  useEffect(() => stable(), []);",
          "  const changing = useCallback(() => consume(value), [value]);",
          "  useEffect(() => changing(), []);",
          "  useEffect(() => changing(), [changing]);",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [{ ruleId: "react-effect-deps", line: 5 }],
    );
  });
});

test("react-hooks-location accepts top-level component and custom-hook calls", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/ValidHooks.tsx",
        content: [
          "function UserProfile() {",
          "  const [user] = useState(null);",
          "  useEffect(() => { console.log('mounted'); }, []);",
          "  useEffect(() => { const callback = () => 'value'; callback(); }, []);",
          "  const helper = () => 'value';",
          "  helper();",
          "  return <div />;",
          "}",
          "function useUser() {",
          "  const [user] = React.useState(null);",
          "  return user;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).findings, []);
  });
});

test("react-hooks-location reports conditional, loop, callback, and utility calls", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/InvalidHooks.tsx",
        content: [
          "function UserProfile({ enabled, users }) {",
          "  if (enabled) { useEffect(() => {}, []); }",
          "  for (const user of users) { useRef(user.id); }",
          "  users.map(user => { useState(user.id); });",
          "  const conditional = enabled && useMemo(() => 1, []);",
          "  return <div />;",
          "}",
          "function helper() { useCallback(() => {}, []); }",
          "function CapitalizedUtility() { useState(0); return 0; }",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "react-hooks-location", line: 2 },
        { ruleId: "react-hooks-location", line: 3 },
        { ruleId: "react-hooks-location", line: 4 },
        { ruleId: "react-hooks-location", line: 5 },
        { ruleId: "react-hooks-location", line: 8 },
        { ruleId: "react-hooks-location", line: 9 },
      ],
    );
  });
});

test("react-hooks-location recognizes null and createElement components", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/ComponentReturns.tsx",
        content: [
          "function EmptyComponent() {",
          "  const [value] = useState(null);",
          "  return null;",
          "}",
          "function ElementComponent() {",
          "  useEffect(() => {}, []);",
          "  return <section />;",
          "}",
          "function CreateElementComponent() {",
          "  useMemo(() => 1, []);",
          "  return React.createElement('div');",
          "}",
          "function useCustomValue() {",
          "  useState(0);",
          "  return 1;",
          "}",
          "function ordinaryHelper() {",
          "  useRef(null);",
          "  return 1;",
          "}",
          "function NestedCallbackComponent() {",
          "  const callback = () => useId();",
          "  return <button onClick={callback} />;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: { ruleId: string; line: number }) => ({
        ruleId: finding.ruleId,
        line: finding.line,
      })),
      [
        { ruleId: "react-hooks-location", line: 18 },
        { ruleId: "react-hooks-location", line: 22 },
      ],
    );
  });
});

test("React functional rules handle JavaScript, TypeScript, JSX, and TSX wrappers", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        {
          path: "src/useJavaScriptState.js",
          content: [
            "function useJavaScriptState() {",
            "  const [items, setItems] = useState([]);",
            "  items.push('item');",
            "  setItems(items);",
            "  return items;",
            "}",
          ].join("\n"),
        },
        {
          path: "src/useTypedState.ts",
          content: [
            "function useTypedState() {",
            "  const [items, setItems] = useState([]);",
            "  (items as Item[]).push('item');",
            "  setItems(items);",
            "  return items;",
            "}",
          ].join("\n"),
        },
        {
          path: "src/TypedEffect.tsx",
          content: [
            "function TypedEffect({ value }: Props) {",
            "  useEffect((function () { consume(value); }) satisfies EffectCallback, [] as const);",
            "  return <div />;",
            "}",
          ].join("\n"),
        },
        {
          path: "src/JsxEffect.jsx",
          content: [
            "function JsxEffect({ value }) {",
            "  useEffect(() => consume(value), []);",
            "  return <div />;",
            "}",
          ].join("\n"),
        },
      ],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(
      result.findings.map((finding: {
        ruleId: string;
        filePath: string;
        line: number;
      }) => ({
        ruleId: finding.ruleId,
        filePath: finding.filePath,
        line: finding.line,
      })),
      [
        {
          ruleId: "react-state-mutation",
          filePath: "src/useJavaScriptState.js",
          line: 3,
        },
        {
          ruleId: "react-state-mutation",
          filePath: "src/useTypedState.ts",
          line: 3,
        },
        {
          ruleId: "react-effect-deps",
          filePath: "src/TypedEffect.tsx",
          line: 2,
        },
        {
          ruleId: "react-effect-deps",
          filePath: "src/JsxEffect.jsx",
          line: 2,
        },
      ],
    );
  });
});

test("Phase 3.2 rules are filtered out when functional analysis is not selected", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/FilteredFunctional.tsx",
        content: [
          "function FilteredFunctional({ value }) {",
          "  const [items, setItems] = useState([]);",
          "  function mutate() { items.push(value); setItems(items); }",
          "  useEffect(() => consume(value), []);",
          "  if (value) useMemo(() => value, []);",
          "  return <div />;",
          "}",
        ].join("\n"),
      }],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "complete");
    assert.deepEqual(result.findings, []);
  });
});

test("new React rules retain deterministic findings and report finding-limit truncation", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/BoundedReactRules.tsx",
        content: [
          "function BoundedReactRules() {",
          "  const [items, setItems] = useState([]);",
          "  function mutate() { items.push('item'); setItems(items); }",
          "  const rows = items.map(item => <li>{item}</li>);",
          "  return <div>{rows}</div>;",
          "}",
        ].join("\n"),
      }],
      categories: ["functional"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "truncated");
    assert.equal(result.truncationReason, "finding_limit");
    assert.equal(result.summary.totalIssues, 1);
    assert.equal(result.findings[0].ruleId, "react-list-key");
  }, { maxFindings: 1, maxAnalysisWork: 10_000 });
});

test("POST /analyze retains the first findings in source order and reports truncation", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        {
          path: "src/repeated.ts",
          content: Array.from({ length: 100 }, (_, index) =>
            `console.log('${index}');`,
          ).join("\n"),
        },
      ],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "truncated");
    assert.equal(result.truncationReason, "finding_limit");
    assert.equal(result.summary.totalIssues, 2);
    assert.deepEqual(
      result.findings.map((finding: { line: number }) => finding.line),
      [1, 2],
    );
  }, { maxFindings: 2, maxAnalysisWork: 10_000 });
});

test("POST /analyze reports work-budget truncation across multiple files", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [
        {
          path: "src/first.ts",
          content: "console.log('a');",
        },
        {
          path: "src/second.ts",
          content: "debugger;\n".repeat(20),
        },
      ],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.analysisStatus, "truncated");
    assert.equal(result.truncationReason, "work_budget");
    assert.equal(result.summary.filesAnalyzed, 2);
    assert.ok(result.findings.length > 0);
    assert.ok(result.findings.every((finding: { filePath: string }) =>
      finding.filePath === "src/first.ts",
    ));
  }, { maxFindings: 100, maxAnalysisWork: 20 });
});

test("analysis limits can be configured and reject unsafe values", () => {
  assert.deepEqual(
    readAnalysisLimits({ MAX_FINDINGS: "12", MAX_ANALYSIS_WORK: "345" }),
    { maxFindings: 12, maxAnalysisWork: 345 },
  );
  assert.throws(
    () => readAnalysisLimits({ MAX_FINDINGS: "0" }),
    /positive integer/,
  );
});

test("analysis treats submitted source as text and never executes it", async () => {
  const marker = "__frontendguard_untrusted_source_execution_test__";
  Reflect.deleteProperty(globalThis, marker);

  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{
        path: "src/untrusted.ts",
        content: `globalThis.${marker} = true;`,
      }],
      categories: ["quality"],
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).analysisStatus, "complete");
    assert.equal(Reflect.has(globalThis, marker), false);
  });
});

test("POST /analyze validates files, categories, paths, and content", async () => {
  await withServer(async (baseUrl) => {
    const invalidPayloads = [
      { files: [], categories: ["quality"] },
      { files: [{ path: "../outside.ts", content: "const x = 1;" }], categories: ["quality"] },
      { files: [{ path: "C:/src/App.tsx", content: "const x = 1;" }], categories: ["quality"] },
      { files: [{ path: "src/styles.css", content: ".app { color: red; }" }], categories: ["quality"] },
      { files: [{ path: "src/empty.ts", content: "  " }], categories: ["quality"] },
      { files: [{ path: "src/a.ts", content: "const a = 1;" }], categories: [] },
      { files: [{ path: "src/a.ts", content: "const a = 1;" }], categories: ["unknown"] },
      {
        files: [
          { path: "src/a.ts", content: "const a = 1;" },
          { path: "src/a.ts", content: "const b = 2;" },
        ],
        categories: ["quality"],
      },
      {
        files: Array.from({ length: 21 }, (_, index) => ({
          path: `src/${index}.ts`,
          content: "const a = 1;",
        })),
        categories: ["quality"],
      },
    ];

    for (const payload of invalidPayloads) {
      const response = await postAnalysis(baseUrl, payload);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error.code, "INVALID_SCAN_REQUEST");
    }
  });
});

test("POST /analyze enforces the combined source size limit", async () => {
  await withServer(async (baseUrl) => {
    const content = "x".repeat(900 * 1024);
    const response = await postAnalysis(baseUrl, {
      files: Array.from({ length: 6 }, (_, index) => ({
        path: `src/${index}.ts`,
        content,
      })),
      categories: ["quality"],
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error.message, /5 MiB/);
  });
});

test("POST /analyze rejects a file that exceeds the per-file limit", async () => {
  await withServer(async (baseUrl) => {
    const response = await postAnalysis(baseUrl, {
      files: [{ path: "src/large.ts", content: "x".repeat(1024 * 1024 + 1) }],
      categories: ["quality"],
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error.message, /1 MiB/);
  });
});
