import { useState } from "react";
import { Icon } from "../components/Icon";
import { sampleScans } from "../data/sampleScans";
import type { NavigationPage, ScanRecord } from "../types";

interface ScanHistoryPageProps {
  onNavigate: (page: NavigationPage) => void;
  onSelectScan: (scan: ScanRecord) => void;
  scans: ScanRecord[];
}

function ScanTable({
  onSelectScan,
  scans,
}: {
  onSelectScan: (scan: ScanRecord) => void;
  scans: ScanRecord[];
}) {
  return (
    <section aria-label="Scan history results" className="panel history-panel">
      <div className="table-scroll">
        <table className="history-table">
          <thead>
            <tr>
              <th scope="col">Source / files</th>
              <th scope="col">Scanned</th>
              <th scope="col">Status</th>
              <th scope="col">Issues</th>
              <th scope="col">Critical</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {scans.map((scan) => (
              <tr key={scan.id}>
                <td>
                  <div className="project-cell">
                    <span className="repository-icon">
                      <Icon name="file" size={16} />
                    </span>
                    <span className="project-cell-copy">
                      <strong>{scan.projectName}</strong>
                      <span>{scan.repository}</span>
                    </span>
                  </div>
                </td>
                <td className="date-cell">{scan.scannedAt}</td>
                <td>
                  <span
                    className={`status-pill status-${scan.status.toLowerCase().replace(" ", "-")}`}
                  >
                    <span aria-hidden="true" className="status-dot" />
                    {scan.status}
                  </span>
                </td>
                <td className="number-cell">{scan.totalIssues}</td>
                <td className="number-cell">
                  <span className={scan.criticalIssues > 0 ? "critical-count" : ""}>
                    {scan.criticalIssues}
                  </span>
                </td>
                <td>
                  <button
                    aria-label={`View details for ${scan.projectName}`}
                    className="icon-button detail-button"
                    onClick={() => onSelectScan(scan)}
                    type="button"
                  >
                    <Icon name="arrowUpRight" size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ScanHistoryPage({
  onNavigate,
  onSelectScan,
  scans,
}: ScanHistoryPageProps) {
  const [showSamples, setShowSamples] = useState(false);
  const visibleScans = showSamples ? sampleScans : scans;

  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            YOUR WORKSPACE
          </div>
          <h1 className="page-title">Scan history</h1>
          <p className="page-description">
            Review findings from scans completed in this browser session.
          </p>
        </div>
        <span className="history-count">
          {showSamples
            ? `${sampleScans.length} sample scans`
            : `${scans.length} ${scans.length === 1 ? "scan" : "scans"} · session only`}
        </span>
      </section>

      {visibleScans.length > 0 ? (
        <>
          <div className={showSamples ? "sample-banner" : "session-banner"} role="note">
            <Icon name="info" size={17} />
            <div>
              <strong>
                {showSamples ? "Temporary sample data" : "Temporary session history"}
              </strong>
              <span>
                {showSamples
                  ? "These example scans are not real workspace results."
                  : "Scan history is held in app memory and will not survive a page reload."}
              </span>
            </div>
            {showSamples && (
              <button
                className="sample-banner-action"
                onClick={() => setShowSamples(false)}
                type="button"
              >
                Show my scans
              </button>
            )}
          </div>
          <ScanTable onSelectScan={onSelectScan} scans={visibleScans} />
        </>
      ) : (
        <section className="history-empty-card">
          <div className="history-empty-graphic" aria-hidden="true">
            <span className="history-empty-ring history-empty-ring-one" />
            <span className="history-empty-ring history-empty-ring-two" />
            <span className="history-empty-clock">
              <Icon name="history" size={25} />
            </span>
          </div>
          <span className="section-kicker">A FRESH START</span>
          <h2>No scans in your history</h2>
          <p>
            Completed scans are kept in app memory for this session only. Run a
            scan to see real findings here, or preview the table with sample
            data.
          </p>
          <div className="history-empty-actions">
            <button
              className="button button-primary"
              onClick={() => onNavigate("newScan")}
              type="button"
            >
              <Icon name="plus" size={17} />
              Start a scan
            </button>
            <button
              className="button button-secondary"
              onClick={() => setShowSamples(true)}
              type="button"
            >
              Preview sample history
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
