import type { ScanRecord } from "../types";

// Preview-only fixtures. They are never presented as live workspace data.
export const sampleScans: ScanRecord[] = [
  {
    id: "sample-001",
    projectName: "orbit-dashboard",
    repository: "acme/orbit-dashboard",
    scannedAt: "Dec 06, 2026 · 10:42 AM",
    status: "Completed",
    totalIssues: 18,
    criticalIssues: 2,
    summary:
      "A sample run found two high-priority items and several opportunities to improve keyboard access.",
  },
  {
    id: "sample-002",
    projectName: "storefront-web",
    repository: "northstar/storefront-web",
    scannedAt: "Dec 04, 2026 · 3:18 PM",
    status: "Completed",
    totalIssues: 9,
    criticalIssues: 0,
    summary:
      "A sample run found a few performance and semantic markup improvements.",
  },
  {
    id: "sample-003",
    projectName: "docs-site",
    repository: "acme/docs-site",
    scannedAt: "Dec 02, 2026 · 9:05 AM",
    status: "In progress",
    totalIssues: 0,
    criticalIssues: 0,
    summary:
      "This sample scan is still in progress and does not contain final findings.",
  },
  {
    id: "sample-004",
    projectName: "marketing-site",
    repository: "northstar/marketing-site",
    scannedAt: "Nov 29, 2026 · 1:27 PM",
    status: "Failed",
    totalIssues: 0,
    criticalIssues: 0,
    summary:
      "This sample run could not complete because the repository could not be reached.",
  },
];
