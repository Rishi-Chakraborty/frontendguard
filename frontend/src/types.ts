export const scanCategories = [
  {
    id: "functional",
    label: "Functional bugs",
    description: "Broken flows, edge cases, and runtime errors",
  },
  {
    id: "quality",
    label: "Code quality",
    description: "Code smells and maintainability issues",
  },
  {
    id: "accessibility",
    label: "Accessibility",
    description: "Inclusive patterns and WCAG guidance",
  },
  {
    id: "security",
    label: "Security",
    description: "Common frontend security risks",
  },
  {
    id: "performance",
    label: "Performance",
    description: "Rendering and loading inefficiencies",
  },
] as const;

export type ScanCategoryId = (typeof scanCategories)[number]["id"];

export const DEFAULT_CATEGORY_SELECTION: Record<ScanCategoryId, boolean> = {
  functional: true,
  quality: true,
  accessibility: true,
  security: true,
  performance: true,
};

export type NavigationPage = "overview" | "newScan" | "history" | "settings";

export type ScanStatus = "Completed" | "In progress" | "Failed";

export interface ScanRecord {
  id: string;
  projectName: string;
  repository: string;
  scannedAt: string;
  status: ScanStatus;
  totalIssues: number;
  criticalIssues: number;
  summary: string;
}
