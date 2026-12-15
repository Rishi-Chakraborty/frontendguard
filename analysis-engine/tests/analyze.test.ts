import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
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
