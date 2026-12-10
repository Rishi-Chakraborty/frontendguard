import { useEffect, useRef } from "react";
import { FindingList } from "./FindingList";
import { Icon } from "./Icon";
import { AnalysisStatusNotice } from "./AnalysisStatusNotice";
import type { ScanRecord } from "../types";

interface ScanDetailsDialogProps {
  scan: ScanRecord;
  onClose: () => void;
}

export function ScanDetailsDialog({ scan, onClose }: ScanDetailsDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    closeButtonRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable?.length) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="dialog-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="scan-details-title"
        aria-modal="true"
        className="scan-dialog"
        ref={dialogRef}
        role="dialog"
      >
        <div className="dialog-topline">
          <span className="dialog-eyebrow">
            {scan.result ? "Scan details" : "Sample scan details"}
          </span>
          <button
            aria-label="Close scan details"
            className="icon-button"
            onClick={onClose}
            ref={closeButtonRef}
            type="button"
          >
            <Icon name="close" />
          </button>
        </div>
        <h2 id="scan-details-title">{scan.projectName}</h2>
        <p className="dialog-repository">{scan.repository}</p>

        <div className="detail-meta">
          <span className={`status-pill status-${scan.status.toLowerCase().replace(" ", "-")}`}>
            <span aria-hidden="true" className="status-dot" />
            {scan.status}
          </span>
          <span>{scan.scannedAt}</span>
        </div>

        <p className="dialog-summary">{scan.summary}</p>

        <div className="detail-counts">
          <div>
            <strong>{scan.totalIssues}</strong>
            <span>Total findings</span>
          </div>
          <div>
            <strong>{scan.criticalIssues}</strong>
            <span>Critical findings</span>
          </div>
        </div>

        {scan.result ? (
          <>
            <div className="dialog-scan-id">
              <span>Scan ID</span>
              <code>{scan.result.scanId}</code>
            </div>
            <div className="dialog-severity-counts" aria-label="Severity breakdown">
              {(["critical", "high", "medium", "low"] as const).map((severity) => (
                <span className={`severity-badge severity-${severity}`} key={severity}>
                  {scan.result?.summary.severityCounts[severity]} {severity}
                </span>
              ))}
            </div>
            <AnalysisStatusNotice result={scan.result} />
            <FindingList findings={scan.result.findings} />
          </>
        ) : (
          <div className="sample-note">
            <Icon name="info" size={16} />
            This is temporary sample content for the UI preview, not a real scan.
          </div>
        )}
      </section>
    </div>
  );
}
