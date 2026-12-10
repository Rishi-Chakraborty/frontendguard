package com.frontendguard.dto;

public record ScanSummary(
        int totalFiles,
        int filesAnalyzed,
        int totalIssues,
        SeverityCounts severityCounts
) {
}
