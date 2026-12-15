import type { ScanResult } from "../types";

export function AnalysisStatusNotice({ result }: { result: ScanResult }) {
  if (result.analysisStatus === "complete") return null;

  const message =
    result.truncationReason === "finding_limit"
      ? "The finding limit was reached. The list retains the earliest findings in submitted-file order and source order; more findings may exist."
      : `The analysis work budget was reached after starting on ${result.summary.filesAnalyzed} of ${result.summary.totalFiles} files. Uninspected source may contain additional findings.`;

  return (
    <div className="analysis-truncated-notice" role="status">
      <strong>Partial analysis — results are truncated</strong>
      <p>{message}</p>
    </div>
  );
}
