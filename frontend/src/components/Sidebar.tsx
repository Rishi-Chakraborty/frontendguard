import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import type { NavigationPage } from "../types";

const navigationItems: {
  id: NavigationPage;
  label: string;
  icon: IconName;
}[] = [
  { id: "overview", label: "Overview", icon: "overview" },
  { id: "newScan", label: "New scan", icon: "scan" },
  { id: "history", label: "Scan history", icon: "history" },
  { id: "settings", label: "Settings", icon: "settings" },
];

interface SidebarProps {
  activePage: NavigationPage;
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (page: NavigationPage) => void;
}

export function Sidebar({
  activePage,
  isOpen,
  onClose,
  onNavigate,
}: SidebarProps) {
  return (
    <>
      {isOpen && (
        <button
          aria-label="Close navigation"
          className="sidebar-backdrop"
          onClick={onClose}
          type="button"
        />
      )}
      <aside
        className={`sidebar${isOpen ? " sidebar-open" : ""}`}
        id="primary-navigation"
      >
        <a
          aria-label="FrontendGuard home"
          className="brand"
          href="#main-content"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("overview");
          }}
        >
          <span className="brand-mark">
            <Icon name="shield" size={21} />
          </span>
          <span className="brand-copy">
            <span className="brand-name">FrontendGuard</span>
            <span className="brand-caption">Code quality, in focus</span>
          </span>
        </a>

        <div className="sidebar-section-label">Workspace</div>
        <nav aria-label="Main navigation" className="primary-nav">
          {navigationItems.map((item) => (
            <button
              aria-current={activePage === item.id ? "page" : undefined}
              className={`nav-item${activePage === item.id ? " is-active" : ""}`}
              key={item.id}
              onClick={() => onNavigate(item.id)}
              type="button"
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
              {item.id === "newScan" && (
                <span aria-hidden="true" className="nav-item-add">
                  <Icon name="plus" size={15} />
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="engine-card">
            <div className="engine-card-heading">
              <span className="engine-indicator" />
              <span>Static analysis</span>
            </div>
            <p>Source is analyzed, never executed, by deterministic rules.</p>
            <span className="engine-status">Java API → analysis engine</span>
          </div>

          <div className="sidebar-footer">
            <span className="footer-shield">
              <Icon name="sparkle" size={15} />
            </span>
            <span>Early access</span>
            <span className="version-label">v0.1</span>
          </div>
        </div>
      </aside>
    </>
  );
}
