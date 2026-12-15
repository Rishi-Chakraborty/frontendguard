import { Icon } from "../components/Icon";
import type { NavigationPage, ScanRecord } from "../types";

const metricDefinitions = [
  { label: "Total scans", icon: "scan" as const },
  { label: "Issues detected", icon: "bug" as const },
  { label: "Critical issues", icon: "shield" as const },
  { label: "Projects scanned", icon: "folder" as const },
];

interface OverviewPageProps {
  scans: ScanRecord[];
  onNavigate: (page: NavigationPage) => void;
  onPreviewHistory: () => void;
  onSelectScan: (scan: ScanRecord) => void;
}

export function OverviewPage({
  scans,
  onNavigate,
  onPreviewHistory,
  onSelectScan,
}: OverviewPageProps) {
  const totalIssues = scans.reduce((total, scan) => total + scan.totalIssues, 0);
  const criticalIssues = scans.reduce(
    (total, scan) => total + scan.criticalIssues,
    0,
  );
  const projectCount = new Set(scans.map((scan) => scan.projectName)).size;
  const metricValues = [scans.length, totalIssues, criticalIssues, projectCount];

  return (
    <div className="page-stack">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            YOUR FRONTEND QUALITY WORKSPACE
          </div>
          <h1 className="page-title">Build with more confidence.</h1>
          <p className="page-description">
            Catch the issues that are easy to miss before they reach your users.
          </p>
        </div>
        <button
          className="button button-primary"
          onClick={() => onNavigate("newScan")}
          type="button"
        >
          <Icon name="plus" size={17} />
          Start a scan
        </button>
      </section>

      <section aria-label="Workspace scan metrics" className="metric-grid">
        {metricDefinitions.map((metric, index) => (
          <article className="metric-card" key={metric.label}>
            <div className={`metric-icon metric-icon-${index}`}>
              <Icon name={metric.icon} size={18} />
            </div>
            <div className="metric-label">{metric.label}</div>
            <div className="metric-value">
              <span>{scans.length === 0 ? "—" : metricValues[index]}</span>
            </div>
            <div className="metric-footnote">
              {scans.length === 0 ? "Waiting for your first scan" : "In this session"}
            </div>
          </article>
        ))}
      </section>

      <section className="first-scan-card">
        <div className="first-scan-art" aria-hidden="true">
          <div className="scan-orbit scan-orbit-outer" />
          <div className="scan-orbit scan-orbit-inner" />
          <div className="scan-core">
            <Icon name="shield" size={31} />
          </div>
          <span className="orbit-spark orbit-spark-one" />
          <span className="orbit-spark orbit-spark-two" />
          <span className="orbit-spark orbit-spark-three" />
        </div>
        <div className="first-scan-copy">
          <span className="section-kicker">A GOOD PLACE TO BEGIN</span>
          <h2>Your first scan is one step away.</h2>
          <p>
            Submit JavaScript or TypeScript source for deterministic static
            checks. Source is sent to the configured API and is never executed.
          </p>
          <button
            className="text-button"
            onClick={() => onNavigate("newScan")}
            type="button"
          >
            Set up your first scan
            <Icon name="arrowUpRight" size={16} />
          </button>
        </div>
        <div className="first-scan-index" aria-hidden="true">
          01
        </div>
      </section>

      <div className="overview-lower-grid">
        <section aria-labelledby="activity-title" className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2 id="activity-title" className="panel-title">
                Recent activity
              </h2>
              <p className="panel-subtitle">A timeline of your latest scans</p>
            </div>
            <button
              aria-label="Open scan history"
              className="icon-button subtle-button"
              onClick={onPreviewHistory}
              type="button"
            >
              <Icon name="arrowUpRight" size={16} />
            </button>
          </div>
          {scans.length === 0 ? (
            <div className="panel-empty">
              <span className="empty-icon">
                <Icon name="history" size={19} />
              </span>
              <div>
                <strong>No scan activity yet</strong>
                <p>Your completed scans will show up here.</p>
              </div>
            </div>
          ) : (
            <div className="activity-list">
              {scans.slice(0, 3).map((scan) => (
                <div className="activity-row" key={scan.id}>
                  <span className="activity-scan-icon">
                    <Icon name="file" size={15} />
                  </span>
                  <div className="activity-row-copy">
                    <strong>{scan.projectName}</strong>
                    <span>{scan.scannedAt}</span>
                  </div>
                  <span className="activity-findings">
                    {scan.totalIssues} {scan.totalIssues === 1 ? "issue" : "issues"}
                  </span>
                  <button
                    aria-label={`View scan ${scan.projectName}`}
                    className="icon-button detail-button"
                    onClick={() => onSelectScan(scan)}
                    type="button"
                  >
                    <Icon name="arrowUpRight" size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="projects-title" className="panel projects-panel">
          <div className="panel-heading">
            <div>
              <h2 id="projects-title" className="panel-title">
                Recent projects
              </h2>
              <p className="panel-subtitle">Source paths from this session</p>
            </div>
            <span aria-label="No project data yet" className="panel-count">
              {projectCount}
            </span>
          </div>
          {scans.length === 0 ? (
            <div className="project-empty">
              <div className="project-empty-icon">
                <Icon name="folder" size={21} />
              </div>
              <strong>Your projects will live here</strong>
              <p>Run a scan to add your first project to this space.</p>
            </div>
          ) : (
            <div className="project-list">
              {[...new Map(scans.map((scan) => [scan.projectName, scan])).values()]
                .slice(0, 4)
                .map((scan) => (
                  <button
                    className="project-row"
                    key={scan.id}
                    onClick={() => onSelectScan(scan)}
                    type="button"
                  >
                    <span className="project-row-icon">
                      <Icon name="file" size={15} />
                    </span>
                    <span className="project-row-name">{scan.projectName}</span>
                    <span className="project-row-issues">{scan.totalIssues}</span>
                  </button>
                ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
