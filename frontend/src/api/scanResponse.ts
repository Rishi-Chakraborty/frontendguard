import type {
  FindingSeverity,
  ScanCategoryId,
  ScanFinding,
  ScanResult,
  SeverityCounts,
} from "../types";

const severities: FindingSeverity[] = ["critical", "high", "medium", "low"];
const categories: ScanCategoryId[] = [
  "functional",
  "quality",
  "accessibility",
  "security",
  "performance",
];
const truncationReasons = ["finding_limit", "work_budget"] as const;
const truncationReasonSet: ReadonlySet<string> = new Set(truncationReasons);
const severitySet: ReadonlySet<string> = new Set(severities);
const categorySet: ReadonlySet<string> = new Set(categories);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSeverityCounts(value: unknown): value is SeverityCounts {
  return (
    isRecord(value) &&
    severities.every(
      (severity) =>
        Number.isInteger(value[severity]) &&
        Number(value[severity]) >= 0,
    )
  );
}

function isScanFinding(value: unknown): value is ScanFinding {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.ruleId === "string" &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    typeof value.severity === "string" &&
    severitySet.has(value.severity) &&
    typeof value.category === "string" &&
    categorySet.has(value.category) &&
    typeof value.filePath === "string" &&
    Number.isInteger(value.line) &&
    Number(value.line) > 0 &&
    typeof value.suggestedFix === "string"
  );
}

function isScanFindingArray(value: unknown): value is ScanFinding[] {
  return Array.isArray(value) && value.every(isScanFinding);
}

export function isScanResult(value: unknown): value is ScanResult {
  if (!isRecord(value) || !isRecord(value.summary)) return false;
  const summary = value.summary;
  const findings = value.findings;
  if (
    typeof value.scanId === "string" &&
    value.status === "completed" &&
    (value.analysisStatus === "complete" || value.analysisStatus === "truncated") &&
    (value.truncationReason === null ||
      (typeof value.truncationReason === "string" &&
      truncationReasonSet.has(value.truncationReason))) &&
    Number.isInteger(summary.totalFiles) &&
    Number(summary.totalFiles) > 0 &&
    Number.isInteger(summary.filesAnalyzed) &&
    Number(summary.filesAnalyzed) > 0 &&
    Number(summary.filesAnalyzed) <= Number(summary.totalFiles) &&
    Number.isInteger(summary.totalIssues) &&
    Number(summary.totalIssues) >= 0 &&
    isSeverityCounts(summary.severityCounts) &&
    isScanFindingArray(findings) &&
    summary.totalIssues === findings.length
  ) {
    const severityCounts = summary.severityCounts as SeverityCounts;
    const observedCounts: SeverityCounts = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const finding of findings) {
      observedCounts[finding.severity] += 1;
    }
    if (
      severities.some(
        (severity) => severityCounts[severity] !== observedCounts[severity],
      )
    ) {
      return false;
    }
    const complete = value.analysisStatus === "complete";
    return complete
      ? value.truncationReason === null &&
          summary.filesAnalyzed === summary.totalFiles
      : value.truncationReason !== null;
  }
  return false;
}
