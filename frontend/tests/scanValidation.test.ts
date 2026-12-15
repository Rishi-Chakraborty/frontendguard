import assert from "node:assert/strict";
import test from "node:test";
import {
  scanLimits,
  validateScanSubmission,
  validateUploadCandidate,
} from "../src/scanValidation";
import { DEFAULT_CATEGORY_SELECTION, scanCategories } from "../src/types";

test("upload validation rejects unsafe paths, duplicates, and unsupported extensions", () => {
  const existing = [{ path: "src/App.tsx", size: 10 }];
  const cases = [
    { path: "C:src/App.tsx", name: "App.tsx", message: /relative and safe/ },
    { path: "C:/src/App.tsx", name: "App.tsx", message: /relative and safe/ },
    { path: "/src/App.tsx", name: "App.tsx", message: /relative and safe/ },
    { path: "../App.tsx", name: "App.tsx", message: /relative and safe/ },
    { path: "src/../App.tsx", name: "App.tsx", message: /relative and safe/ },
    { path: "src/App.tsx", name: "App.tsx", message: /already selected/ },
    { path: "src/styles.css", name: "styles.css", message: /JavaScript or TypeScript/ },
  ];

  for (const candidate of cases) {
    assert.match(
      validateUploadCandidate({ ...candidate, size: 10 }, existing) ?? "",
      candidate.message,
    );
  }
  assert.match(
    validateUploadCandidate({ name: "App.tsx", path: "", size: 1 }, []) ?? "",
    /relative and safe/,
  );
});

test("upload validation enforces individual, combined, and file-count limits", () => {
  assert.match(
    validateUploadCandidate(
      { name: "large.ts", path: "large.ts", size: scanLimits.maxFileBytes + 1 },
      [],
    ) ?? "",
    /1 MiB/,
  );
  assert.match(
    validateUploadCandidate(
      { name: "extra.ts", path: "extra.ts", size: 1 },
      Array.from({ length: scanLimits.maxFiles }, (_, index) => ({
        path: `src/${index}.ts`,
        size: 1,
      })),
    ) ?? "",
    /at most 20 files/,
  );
  assert.match(
    validateUploadCandidate(
      { name: "extra.ts", path: "extra.ts", size: 2 },
      [{ path: "src/large.ts", size: scanLimits.maxTotalSourceBytes - 1 }],
    ) ?? "",
    /5 MiB combined/,
  );
});

test("submission validation enforces backend path, file, and combined-source limits", () => {
  const valid = [{ path: "src/App.tsx", content: "const App = () => null;" }];
  assert.equal(validateScanSubmission(valid, ["quality"]), null);
  assert.match(
    validateScanSubmission([{ path: "C:src/App.tsx", content: "x" }], ["quality"]) ?? "",
    /safe relative path/,
  );
  assert.match(
    validateScanSubmission([{ path: "src/empty.ts", content: " " }], ["quality"]) ?? "",
    /does not contain source code/,
  );
  assert.match(
    validateScanSubmission(
      [{ path: "src/large.ts", content: "x".repeat(scanLimits.maxFileBytes + 1) }],
      ["quality"],
    ) ?? "",
    /1 MiB/,
  );
  assert.match(
    validateScanSubmission(
      Array.from({ length: 6 }, (_, index) => ({
        path: `src/${index}.ts`,
        content: "x".repeat(900 * 1024),
      })),
      ["quality"],
    ) ?? "",
    /5 MiB/,
  );
});

test("submission validation enforces file count, unique paths, and JSON body size", () => {
  assert.match(
    validateScanSubmission(
      Array.from({ length: scanLimits.maxFiles + 1 }, (_, index) => ({
        path: `src/${index}.ts`,
        content: "x",
      })),
      ["quality"],
    ) ?? "",
    /at most 20 files/,
  );
  assert.match(
    validateScanSubmission(
      [
        { path: "src/App.tsx", content: "const a = 1;" },
        { path: "src/App.tsx", content: "const b = 2;" },
      ],
      ["quality"],
    ) ?? "",
    /Duplicate file path/,
  );
  assert.match(
    validateScanSubmission(
      Array.from({ length: 5 }, (_, index) => ({
        path: `src/${index}.ts`,
        content: '"'.repeat(scanLimits.maxFileBytes),
      })),
      ["quality"],
    ) ?? "",
    /including JSON formatting/,
  );
});

test("only categories with current rules are selectable", () => {
  assert.deepEqual(
    scanCategories.filter((category) => category.supported).map((category) => category.id),
    ["quality", "accessibility", "security"],
  );
  assert.equal(DEFAULT_CATEGORY_SELECTION.functional, false);
  assert.equal(DEFAULT_CATEGORY_SELECTION.performance, false);
});
