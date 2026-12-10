package com.frontendguard.dto;

public record ScanFinding(
        String id,
        String ruleId,
        String title,
        String description,
        FindingSeverity severity,
        ScanCategory category,
        String filePath,
        int line,
        String suggestedFix
) {
}
