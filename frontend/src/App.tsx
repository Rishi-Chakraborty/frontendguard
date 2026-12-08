import { useState } from "react";
import { Icon } from "./components/Icon";
import { ScanDetailsDialog } from "./components/ScanDetailsDialog";
import { Sidebar } from "./components/Sidebar";
import { OverviewPage } from "./pages/OverviewPage";
import { NewScanPage } from "./pages/NewScanPage";
import { ScanHistoryPage } from "./pages/ScanHistoryPage";
import { SettingsPage } from "./pages/SettingsPage";
import {
  DEFAULT_CATEGORY_SELECTION,
  type NavigationPage,
  type ScanCategoryId,
  type ScanRecord,
} from "./types";

const pageLabels: Record<NavigationPage, string> = {
  overview: "Overview",
  newScan: "New scan",
  history: "Scan history",
  settings: "Settings",
};

function App() {
  const [activePage, setActivePage] = useState<NavigationPage>("overview");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedScan, setSelectedScan] = useState<ScanRecord | null>(null);
  const [defaultCategories, setDefaultCategories] = useState(
    DEFAULT_CATEGORY_SELECTION,
  );
  const [notifications, setNotifications] = useState({
    completedScans: true,
    criticalFindings: true,
  });

  function navigateTo(page: NavigationPage) {
    setActivePage(page);
    setIsSidebarOpen(false);
  }

  function toggleDefaultCategory(category: ScanCategoryId) {
    setDefaultCategories((current) => ({
      ...current,
      [category]: !current[category],
    }));
  }

  function toggleNotification(
    preference: keyof typeof notifications,
  ) {
    setNotifications((current) => ({
      ...current,
      [preference]: !current[preference],
    }));
  }

  return (
    <div className="app-shell min-h-screen">
      <Sidebar
        activePage={activePage}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onNavigate={navigateTo}
      />

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-leading">
            <button
              aria-label="Open navigation"
              aria-controls="primary-navigation"
              aria-expanded={isSidebarOpen}
              className="icon-button mobile-menu-button"
              onClick={() => setIsSidebarOpen(true)}
              type="button"
            >
              <Icon name="menu" />
            </button>
            <div className="breadcrumbs" aria-label="Current page">
              <span>Workspace</span>
              <Icon name="chevronRight" size={14} />
              <span className="breadcrumb-current">
                {pageLabels[activePage]}
              </span>
            </div>
          </div>

          <div className="topbar-actions">
            <span className="connection-badge">
              <span aria-hidden="true" className="status-dot" />
              API not connected
            </span>
            <div
              aria-label="Personal workspace"
              className="user-avatar"
              title="Personal workspace"
            >
              FG
            </div>
          </div>
        </header>

        <main className="page-content" id="main-content">
          {activePage === "overview" && (
            <OverviewPage
              onNavigate={navigateTo}
              onPreviewHistory={() => navigateTo("history")}
            />
          )}
          {activePage === "newScan" && (
            <NewScanPage defaultCategories={defaultCategories} />
          )}
          {activePage === "history" && (
            <ScanHistoryPage
              onNavigate={navigateTo}
              onSelectScan={setSelectedScan}
            />
          )}
          {activePage === "settings" && (
            <SettingsPage
              categories={defaultCategories}
              notifications={notifications}
              onToggleCategory={toggleDefaultCategory}
              onToggleNotification={toggleNotification}
            />
          )}
        </main>
      </div>

      {selectedScan && (
        <ScanDetailsDialog
          onClose={() => setSelectedScan(null)}
          scan={selectedScan}
        />
      )}
    </div>
  );
}

export default App;
