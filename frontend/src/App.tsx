import { useState } from "react";
import { Icon } from "./components/Icon";
import { ScanDetailsDialog } from "./components/ScanDetailsDialog";
import { Sidebar } from "./components/Sidebar";
import { OverviewPage } from "./pages/OverviewPage";
import { NewScanPage } from "./pages/NewScanPage";
import { ScanHistoryPage } from "./pages/ScanHistoryPage";
import { SettingsPage } from "./pages/SettingsPage";
import type { ScanSourceFile } from "./api/scans";
import {
  DEFAULT_CATEGORY_SELECTION,
  type NavigationPage,
  type ScanCategoryId,
  type ScanRecord,
  type ScanResult,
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
  const [scans, setScans] = useState<ScanRecord[]>([]);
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

  function recordScan(result: ScanResult, files: ScanSourceFile[]) {
    const firstPath = files[0]?.path ?? "Source code";
    const criticalIssues = result.summary.severityCounts.critical;
    const scan: ScanRecord = {
      id: result.scanId,
      projectName:
        files.length === 1 ? firstPath : `${firstPath} + ${files.length - 1} more`,
      repository: `${files.length} source ${files.length === 1 ? "file" : "files"}${
        result.analysisStatus === "truncated" ? " · Partial analysis" : ""
      }`,
      scannedAt: new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date()),
      status: "Completed",
      totalIssues: result.summary.totalIssues,
      criticalIssues,
      summary:
        result.analysisStatus === "truncated"
          ? `Partial analysis returned ${result.summary.totalIssues} finding${result.summary.totalIssues === 1 ? "" : "s"}; additional findings may exist.`
          : `${result.summary.totalIssues} finding${result.summary.totalIssues === 1 ? "" : "s"} returned by static analysis.`,
      result,
    };

    setScans((current) => [scan, ...current]);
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
              Session-only history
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
              onSelectScan={setSelectedScan}
              onNavigate={navigateTo}
              onPreviewHistory={() => navigateTo("history")}
              scans={scans}
            />
          )}
          {activePage === "newScan" && (
            <NewScanPage
              defaultCategories={defaultCategories}
              onScanComplete={recordScan}
            />
          )}
          {activePage === "history" && (
            <ScanHistoryPage
              onNavigate={navigateTo}
              onSelectScan={setSelectedScan}
              scans={scans}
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
