package com.frontendguard.dto;

import java.util.List;

public record AnalysisResponse(
        AnalysisStatus analysisStatus,
        TruncationReason truncationReason,
        AnalysisSummary summary,
        List<ScanFinding> findings
) {
}
