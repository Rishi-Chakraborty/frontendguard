import { Icon } from "./Icon";
import { FindingList } from "./FindingList";
import { AnalysisStatusNotice } from "./AnalysisStatusNotice";
import type { ScanResult } from "../types";

const severityOrder = ["critical", "high", "medium", "low"] as const;

interface ScanResultsPanelProps {
  result: ScanResult;
}

export function ScanResultsPanel({ result }: ScanResultsPanelProps) {
  return (
    <section
      aria-labelledby="scan-results-title"
      className="panel scan-results-panel"
      aria-live="polite"
    >
      <div className="results-heading">
        <div className="results-heading-main">
          <span className="results-success-icon">
            <Icon name="checkCircle" size={20} />
          </span>
          <div>
            <span className="section-kicker">
              {result.analysisStatus === "complete"
                ? "STATIC ANALYSIS COMPLETE"
                : "STATIC ANALYSIS PARTIAL"}
            </span>
            <h2 className="panel-title" id="scan-results-title">
              Scan results
            </h2>
            <p className="panel-subtitle">
              ID <code>{result.scanId}</code>
            </p>
          </div>
        </div>
        <span className="status-pill status-completed">
          <span aria-hidden="true" className="status-dot" />
          {result.analysisStatus === "complete" ? "Completed" : "Truncated"}
        </span>
      </div>

      <div className="results-stat-row">
        <div className="results-stat">
          <strong>{result.summary.filesAnalyzed}</strong>
          <span>
            {result.analysisStatus === "truncated"
              ? `of ${result.summary.totalFiles} files analyzed`
              : result.summary.totalFiles === 1
                ? "File analyzed"
                : "Files analyzed"}
          </span>
        </div>
        <div className="results-stat">
          <strong>{result.summary.totalIssues}</strong>
          <span>{result.summary.totalIssues === 1 ? "Finding" : "Findings"}</span>
        </div>
        {severityOrder.map((severity) => (
          <div className="results-stat" key={severity}>
            <strong className={`severity-text-${severity}`}>
              {result.summary.severityCounts[severity]}
            </strong>
            <span>{severity}</span>
          </div>
        ))}
      </div>

      <AnalysisStatusNotice result={result} />
      <FindingList findings={result.findings} />
      <p className="results-disclaimer">
        Static analysis is a starting point, not a guarantee that code is free
        of defects.
      </p>
    </section>
  );
}
