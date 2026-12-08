import { useState } from "react";
import { Icon } from "../components/Icon";
import { sampleScans } from "../data/sampleScans";
import type { NavigationPage, ScanRecord } from "../types";

interface ScanHistoryPageProps {
  onNavigate: (page: NavigationPage) => void;
  onSelectScan: (scan: ScanRecord) => void;
}

export function ScanHistoryPage({
  onNavigate,
  onSelectScan,
}: ScanHistoryPageProps) {
  const [showSamples, setShowSamples] = useState(false);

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
            Follow scan progress and revisit findings from your projects.
          </p>
        </div>
        <span className="history-count">
          {showSamples ? `${sampleScans.length} sample scans` : "No data yet"}
        </span>
      </section>

      {showSamples ? (
        <>
          <div className="sample-banner" role="note">
            <Icon name="info" size={17} />
            <div>
              <strong>Temporary sample data</strong>
              <span>
                These example scans are for preview only and are not real
                workspace results.
              </span>
            </div>
            <button
              className="sample-banner-action"
              onClick={() => setShowSamples(false)}
              type="button"
            >
              Hide samples
            </button>
          </div>
          <section aria-label="Temporary sample scan history" className="panel history-panel">
            <div className="table-scroll">
              <table className="history-table">
                <thead>
                  <tr>
                    <th scope="col">Project / repository</th>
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
                  {sampleScans.map((scan) => (
                    <tr key={scan.id}>
                      <td>
                        <div className="project-cell">
                          <span className="repository-icon">
                            <Icon name="github" size={17} />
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
                        <span
                          className={
                            scan.criticalIssues > 0 ? "critical-count" : ""
                          }
                        >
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
            Once you run a scan, its status and findings will be collected here.
            You can also preview the table with clearly marked sample data.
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
