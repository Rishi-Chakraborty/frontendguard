export const scanCategories = [
  {
    id: "functional",
    label: "Functional bugs",
    description: "Broken flows, edge cases, and runtime errors",
    supported: false,
  },
  {
    id: "quality",
    label: "Code quality",
    description: "Code smells and maintainability issues",
    supported: true,
  },
  {
    id: "accessibility",
    label: "Accessibility",
    description: "Inclusive patterns and WCAG guidance",
    supported: true,
  },
  {
    id: "security",
    label: "Security",
    description: "Common frontend security risks",
    supported: true,
  },
  {
    id: "performance",
    label: "Performance",
    description: "Rendering and loading inefficiencies",
    supported: false,
  },
] as const;

export type ScanCategoryId = (typeof scanCategories)[number]["id"];

export const DEFAULT_CATEGORY_SELECTION: Record<ScanCategoryId, boolean> = {
  functional: false,
  quality: true,
  accessibility: true,
  security: true,
  performance: false,
};

export type NavigationPage = "overview" | "newScan" | "history" | "settings";

export type ScanStatus = "Completed" | "In progress" | "Failed";

export type FindingSeverity = "critical" | "high" | "medium" | "low";

export interface ScanFinding {
  id: string;
  ruleId: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  category: ScanCategoryId;
  filePath: string;
  line: number;
  suggestedFix: string;
}

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export interface ScanResult {
  scanId: string;
  status: "completed";
  analysisStatus: "complete" | "truncated";
  truncationReason: "finding_limit" | "work_budget" | null;
  summary: {
    totalFiles: number;
    filesAnalyzed: number;
    totalIssues: number;
    severityCounts: SeverityCounts;
  };
  findings: ScanFinding[];
}

export interface ScanRecord {
  id: string;
  projectName: string;
  repository: string;
  scannedAt: string;
  status: ScanStatus;
  totalIssues: number;
  criticalIssues: number;
  summary: string;
  result?: ScanResult;
}
