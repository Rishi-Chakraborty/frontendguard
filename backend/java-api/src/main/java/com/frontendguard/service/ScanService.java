package com.frontendguard.service;

import com.frontendguard.dto.AnalysisResponse;
import com.frontendguard.dto.CreateScanRequest;
import com.frontendguard.dto.FindingSeverity;
import com.frontendguard.dto.ScanFinding;
import com.frontendguard.dto.ScanResponse;
import com.frontendguard.dto.ScanSummary;
import com.frontendguard.dto.SeverityCounts;
import com.frontendguard.integration.AnalysisEngineClient;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class ScanService {

    private static final int MAX_FILE_BYTES = 1_048_576;
    private static final int MAX_TOTAL_BYTES = 5 * 1_048_576;
    private static final Set<String> SUPPORTED_EXTENSIONS = Set.of(
            ".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".mts", ".cts"
    );

    private final AnalysisEngineClient analysisEngineClient;

    public ScanService(AnalysisEngineClient analysisEngineClient) {
        this.analysisEngineClient = analysisEngineClient;
    }

    public ScanResponse createScan(CreateScanRequest request) {
        validateFiles(request);
        UUID scanId = UUID.randomUUID();
        AnalysisResponse analysis = analysisEngineClient.analyze(request);
        List<ScanFinding> findings = List.copyOf(analysis.findings());

        return new ScanResponse(
                scanId,
                "completed",
                analysis.analysisStatus(),
                analysis.truncationReason(),
                new ScanSummary(
                        request.files().size(),
                        analysis.summary().filesAnalyzed(),
                        findings.size(),
                        countSeverities(findings)
                ),
                findings
        );
    }

    private void validateFiles(CreateScanRequest request) {
        Set<String> paths = new HashSet<>();
        int totalBytes = 0;
        for (var file : request.files()) {
            if (!isSafeRelativePath(file.path())) {
                throw new InvalidScanRequestException(
                        "File paths must be safe relative paths."
                );
            }
            String lowerPath = file.path().toLowerCase();
            int extensionStart = lowerPath.lastIndexOf('.');
            if (extensionStart < 0
                    || !SUPPORTED_EXTENSIONS.contains(lowerPath.substring(extensionStart))) {
                throw new InvalidScanRequestException(
                        "File \"" + file.path() + "\" must be JavaScript or TypeScript source."
                );
            }
            if (!paths.add(file.path())) {
                throw new InvalidScanRequestException(
                        "Duplicate file path: " + file.path() + "."
                );
            }
            int bytes = file.content().getBytes(StandardCharsets.UTF_8).length;
            if (bytes > MAX_FILE_BYTES) {
                throw new InvalidScanRequestException(
                        "File \"" + file.path() + "\" exceeds the 1 MiB file limit."
                );
            }
            totalBytes += bytes;
        }
        if (totalBytes > MAX_TOTAL_BYTES) {
            throw new InvalidScanRequestException(
                    "Combined source files exceed the 5 MiB limit."
            );
        }
    }

    private boolean isSafeRelativePath(String path) {
        if (path.startsWith("/")
                || path.matches("^[a-zA-Z]:.*")
                || path.contains("\\")
                || path.contains("\0")) {
            return false;
        }
        for (String segment : path.split("/")) {
            if (segment.equals(".") || segment.equals("..")) {
                return false;
            }
        }
        return true;
    }

    private SeverityCounts countSeverities(List<ScanFinding> findings) {
        int critical = 0;
        int high = 0;
        int medium = 0;
        int low = 0;
        for (ScanFinding finding : findings) {
            if (finding.severity() == FindingSeverity.CRITICAL) critical++;
            if (finding.severity() == FindingSeverity.HIGH) high++;
            if (finding.severity() == FindingSeverity.MEDIUM) medium++;
            if (finding.severity() == FindingSeverity.LOW) low++;
        }
        return new SeverityCounts(critical, high, medium, low);
    }
}
