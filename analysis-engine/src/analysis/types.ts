export const analysisCategories = [
  "functional",
  "quality",
  "accessibility",
  "security",
  "performance",
] as const;

export type AnalysisCategory = (typeof analysisCategories)[number];
export type FindingSeverity = "critical" | "high" | "medium" | "low";
export type AnalysisStatus = "complete" | "truncated";
export type TruncationReason = "finding_limit" | "work_budget";

export interface SourceFileInput {
  path: string;
  content: string;
}

export interface AnalysisRequest {
  files: SourceFileInput[];
  categories: AnalysisCategory[];
}

export interface Finding {
  id: string;
  ruleId: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  category: AnalysisCategory;
  filePath: string;
  line: number;
  suggestedFix: string;
}

export interface AnalysisSummary {
  totalFiles: number;
  filesAnalyzed: number;
  totalIssues: number;
  severityCounts: Record<FindingSeverity, number>;
}

export interface AnalysisResponse {
  analysisStatus: AnalysisStatus;
  truncationReason: TruncationReason | null;
  summary: AnalysisSummary;
  findings: Finding[];
}
