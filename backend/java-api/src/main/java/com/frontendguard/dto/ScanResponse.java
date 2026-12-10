package com.frontendguard.dto;

import java.util.List;
import java.util.UUID;

public record ScanResponse(
        UUID scanId,
        String status,
        AnalysisStatus analysisStatus,
        TruncationReason truncationReason,
        ScanSummary summary,
        List<ScanFinding> findings
) {
}
