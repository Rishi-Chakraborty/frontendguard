import { Icon } from "../components/Icon";
import {
  scanCategories,
  type ScanCategoryId,
} from "../types";

interface SettingsPageProps {
  categories: Record<ScanCategoryId, boolean>;
  notifications: {
    completedScans: boolean;
    criticalFindings: boolean;
  };
  onToggleCategory: (category: ScanCategoryId) => void;
  onToggleNotification: (
    preference: keyof SettingsPageProps["notifications"],
  ) => void;
}

function PreferenceSwitch({
  checked,
  description,
  disabled = false,
  label,
  onChange,
  comingSoon = false,
}: {
  checked: boolean;
  description: string;
  disabled?: boolean;
  label: string;
  onChange: () => void;
  comingSoon?: boolean;
}) {
  return (
    <label className="preference-row">
      <span className="preference-copy">
        <strong>{label}</strong>
        <span>{description}</span>
      </span>
      {comingSoon && <span className="availability-chip">Coming soon</span>}
      <span className={`switch${checked ? " is-on" : ""}`}>
        <input checked={checked} disabled={disabled} onChange={onChange} type="checkbox" />
        <span aria-hidden="true" className="switch-track" />
      </span>
    </label>
  );
}

export function SettingsPage({
  categories,
  notifications,
  onToggleCategory,
  onToggleNotification,
}: SettingsPageProps) {
  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            PREFERENCES
          </div>
          <h1 className="page-title">Settings</h1>
          <p className="page-description">
            Set up how your workspace should behave.
          </p>
        </div>
        <span className="draft-badge">
          <Icon name="info" size={14} />
          Session only
        </span>
      </section>

      <div className="settings-grid">
        <section aria-labelledby="defaults-title" className="panel settings-panel">
          <div className="settings-panel-heading">
            <span className="settings-panel-icon">
              <Icon name="sliders" size={18} />
            </span>
            <div>
              <h2 id="defaults-title" className="panel-title">
                Default scan categories
              </h2>
              <p className="panel-subtitle">
                Preselected when you start a new scan.
              </p>
            </div>
          </div>
          <div className="preference-list">
            {scanCategories.map((category) => (
              <PreferenceSwitch
                checked={categories[category.id]}
                description={category.description}
                disabled={!category.supported}
                key={category.id}
                label={category.label}
                onChange={() => onToggleCategory(category.id)}
                comingSoon={!category.supported}
              />
            ))}
          </div>
          <p className="settings-footnote">
            These defaults are kept in page state only and reset when you reload.
          </p>
        </section>

        <div className="settings-side-stack">
          <section aria-labelledby="notifications-title" className="panel settings-panel">
            <div className="settings-panel-heading">
              <span className="settings-panel-icon">
                <Icon name="bell" size={18} />
              </span>
              <div>
                <h2 id="notifications-title" className="panel-title">
                  Notifications
                </h2>
                <p className="panel-subtitle">Choose what you would hear about.</p>
              </div>
            </div>
            <div className="preference-list">
              <PreferenceSwitch
                checked={notifications.completedScans}
                description="When a scan finishes"
                label="Scan completion"
                onChange={() => onToggleNotification("completedScans")}
              />
              <PreferenceSwitch
                checked={notifications.criticalFindings}
                description="When a critical issue is found"
                label="Critical findings"
                onChange={() => onToggleNotification("criticalFindings")}
              />
            </div>
            <p className="settings-footnote">
              These controls are a local UI preview; no notifications are sent.
            </p>
          </section>

          <section aria-labelledby="connection-title" className="panel connection-panel">
            <div className="settings-panel-heading">
              <span className="settings-panel-icon connection-icon">
                <Icon name="code" size={18} />
              </span>
              <div>
                <h2 id="connection-title" className="panel-title">
                  Scan routing
                </h2>
                <p className="panel-subtitle">
                  The Java API forwards scans to the analysis engine.
                </p>
              </div>
            </div>
            <div className="connection-row">
              <span>Java core API</span>
              <span className="connection-state">
                <span aria-hidden="true" className="status-dot" />
                On scan submission
              </span>
            </div>
            <div className="connection-row">
              <span>Analysis engine</span>
              <span className="connection-state">
                <span aria-hidden="true" className="status-dot" />
                On scan submission
              </span>
            </div>
            <p className="settings-footnote">
              Source is sent through the Java API only when you submit a scan.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
