import { Icon } from "../components/Icon";
import type { NavigationPage } from "../types";

const metrics = [
  { label: "Total scans", icon: "scan" as const },
  { label: "Issues detected", icon: "bug" as const },
  { label: "Critical issues", icon: "shield" as const },
  { label: "Projects scanned", icon: "folder" as const },
];

interface OverviewPageProps {
  onNavigate: (page: NavigationPage) => void;
  onPreviewHistory: () => void;
}

export function OverviewPage({
  onNavigate,
  onPreviewHistory,
}: OverviewPageProps) {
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
        {metrics.map((metric, index) => (
          <article className="metric-card" key={metric.label}>
            <div className={`metric-icon metric-icon-${index}`}>
              <Icon name={metric.icon} size={18} />
            </div>
            <div className="metric-label">{metric.label}</div>
            <div aria-label="No scan data yet" className="metric-value">
              <span>—</span>
            </div>
            <div className="metric-footnote">Waiting for your first scan</div>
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
            Choose a public GitHub repository or paste a small piece of
            frontend code. Nothing is sent anywhere yet—the analysis API
            connection is not part of this UI preview.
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
          <div className="panel-empty">
            <span className="empty-icon">
              <Icon name="history" size={19} />
            </span>
            <div>
              <strong>No scan activity yet</strong>
              <p>Your completed scans will show up here.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="projects-title" className="panel projects-panel">
          <div className="panel-heading">
            <div>
              <h2 id="projects-title" className="panel-title">
                Recent projects
              </h2>
              <p className="panel-subtitle">Projects you have scanned</p>
            </div>
            <span aria-label="No project data yet" className="panel-count">
              —
            </span>
          </div>
          <div className="project-empty">
            <div className="project-empty-icon">
              <Icon name="folder" size={21} />
            </div>
            <strong>Your projects will live here</strong>
            <p>Run a scan to add your first project to this space.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
