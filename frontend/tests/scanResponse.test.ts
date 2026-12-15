import assert from "node:assert/strict";
import test from "node:test";
import { isScanResult } from "../src/api/scanResponse";

const legacyResponse = {
  scanId: "b508fdbe-1757-49ba-a72e-8cf073e9ffc3",
  status: "completed",
  summary: {
    totalFiles: 1,
    totalIssues: 3,
    severityCounts: {
      critical: 0,
      high: 0,
      medium: 2,
      low: 1,
    },
  },
  findings: [
    {
      id: "accd5088-f8f2-472c-b660-9aca13ba8aa6",
      ruleId: "no-console-log",
      title: "Console logging left in source",
      description:
        "Console output can expose implementation details and create noise in browser developer tools.",
      severity: "low",
      category: "quality",
      filePath: "src/PastedSource.tsx",
      line: 2,
      suggestedFix:
        "Remove the console.log call or use the application's approved logging utility.",
    },
    {
      id: "5cb09c53-33ca-483a-8ec9-6883336669c4",
      ruleId: "no-debugger",
      title: "Debugger statement left in source",
      description:
        "A debugger statement can pause execution for users when developer tools are open.",
      severity: "medium",
      category: "quality",
      filePath: "src/PastedSource.tsx",
      line: 3,
      suggestedFix: "Remove the debugger statement before shipping this code.",
    },
    {
      id: "c8325506-55b3-47ba-b024-6b1ae36f3766",
      ruleId: "img-alt",
      title: "Image is missing alternative text",
      description:
        "An image without an alt attribute may not have an accessible text alternative.",
      severity: "medium",
      category: "accessibility",
      filePath: "src/PastedSource.tsx",
      line: 4,
      suggestedFix:
        'Add descriptive alt text, or use alt="" when the image is purely decorative.',
    },
  ],
};

test("rejects the legacy response that lacks hardened analysis metadata", () => {
  assert.equal(isScanResult(legacyResponse), false);
});

test("accepts a complete response with the hardened contract", () => {
  const currentResponse = {
    ...legacyResponse,
    analysisStatus: "complete",
    truncationReason: null,
    summary: {
      ...legacyResponse.summary,
      filesAnalyzed: 1,
    },
  };

  assert.equal(isScanResult(currentResponse), true);
});

test("accepts a truncated response and rejects inconsistent summary counts", () => {
  const truncatedResponse = {
    ...legacyResponse,
    analysisStatus: "truncated",
    truncationReason: "finding_limit",
    summary: {
      ...legacyResponse.summary,
      filesAnalyzed: 1,
    },
  };
  assert.equal(isScanResult(truncatedResponse), true);

  assert.equal(
    isScanResult({
      ...truncatedResponse,
      summary: { ...truncatedResponse.summary, totalIssues: 2 },
    }),
    false,
  );
});
