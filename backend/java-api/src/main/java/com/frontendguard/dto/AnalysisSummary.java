package com.frontendguard.dto;

public record AnalysisSummary(
        int totalFiles,
        int filesAnalyzed,
        int totalIssues,
        SeverityCounts severityCounts
) {
}
