package com.frontendguard.integration;

import com.frontendguard.dto.AnalysisResponse;
import com.frontendguard.dto.AnalysisStatus;
import com.frontendguard.dto.CreateScanRequest;
import com.frontendguard.dto.FindingSeverity;
import com.frontendguard.dto.ScanCategory;
import com.frontendguard.dto.ScanFinding;
import com.frontendguard.dto.ScanFileRequest;
import org.springframework.stereotype.Component;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.http.HttpTimeoutException;
import java.net.SocketTimeoutException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

@Component
public class AnalysisEngineClient {

    private final RestClient restClient;

    public AnalysisEngineClient(RestClient analysisEngineRestClient) {
        this.restClient = analysisEngineRestClient;
    }

    public AnalysisResponse analyze(CreateScanRequest request) {
        try {
            AnalysisResponse response = restClient.post()
                    .uri("/analyze")
                    .body(request)
                    .retrieve()
                    .body(AnalysisResponse.class);
            if (response == null || response.findings() == null || response.summary() == null) {
                throw invalidResponse();
            }
            if (!isValidResponse(request, response)) {
                throw invalidResponse();
            }
            return response;
        } catch (ResourceAccessException exception) {
            if (hasTimeoutCause(exception)) {
                throw new AnalysisEngineException(
                        504,
                        "ANALYSIS_ENGINE_TIMEOUT",
                        "The analysis engine did not respond in time.",
                        exception
                );
            }
            throw new AnalysisEngineException(
                    502,
                    "ANALYSIS_ENGINE_UNAVAILABLE",
                    "The analysis engine is unavailable.",
                    exception
            );
        } catch (RestClientException exception) {
            if (hasUnreadableBodyCause(exception)) {
                throw invalidResponse(exception);
            }
            throw new AnalysisEngineException(
                    502,
                    "ANALYSIS_ENGINE_FAILURE",
                    "The analysis engine could not complete the request.",
                    exception
            );
        }
    }

    private AnalysisEngineException invalidResponse() {
        return invalidResponse(null);
    }

    private AnalysisEngineException invalidResponse(Throwable cause) {
        return new AnalysisEngineException(
                502,
                "INVALID_ANALYSIS_RESPONSE",
                "The analysis engine returned an invalid response.",
                cause
        );
    }

    private boolean isValidResponse(CreateScanRequest request, AnalysisResponse response) {
        if (response.analysisStatus() == null
                || response.summary() == null
                || response.findings() == null
                || response.summary().severityCounts() == null
                || response.summary().totalFiles() != request.files().size()
                || response.summary().filesAnalyzed() < 1
                || response.summary().filesAnalyzed() > response.summary().totalFiles()
                || response.summary().totalIssues() != response.findings().size()) {
            return false;
        }

        if (response.analysisStatus() == AnalysisStatus.COMPLETE) {
            if (response.truncationReason() != null
                    || response.summary().filesAnalyzed() != response.summary().totalFiles()) {
                return false;
            }
        } else if (response.analysisStatus() == AnalysisStatus.TRUNCATED) {
            if (response.truncationReason() == null) return false;
        } else {
            return false;
        }

        Map<String, Integer> fileLineCounts = new HashMap<>();
        for (ScanFileRequest file : request.files()) {
            fileLineCounts.put(file.path(), countLines(file.content()));
        }
        Set<String> selectedCategories = new HashSet<>(request.categories());
        int critical = 0;
        int high = 0;
        int medium = 0;
        int low = 0;
        for (ScanFinding finding : response.findings()) {
            if (!hasRequiredFields(finding)
                    || !fileLineCounts.containsKey(finding.filePath())
                    || !selectedCategories.contains(finding.category().value())
                    || finding.line() > fileLineCounts.get(finding.filePath())) {
                return false;
            }
            if (finding.severity() == FindingSeverity.CRITICAL) critical++;
            if (finding.severity() == FindingSeverity.HIGH) high++;
            if (finding.severity() == FindingSeverity.MEDIUM) medium++;
            if (finding.severity() == FindingSeverity.LOW) low++;
        }

        var counts = response.summary().severityCounts();
        return counts.critical() == critical
                && counts.high() == high
                && counts.medium() == medium
                && counts.low() == low;
    }

    private boolean hasRequiredFields(ScanFinding finding) {
        return finding != null
                && isNotBlank(finding.id())
                && isNotBlank(finding.ruleId())
                && isNotBlank(finding.title())
                && isNotBlank(finding.description())
                && finding.severity() != null
                && finding.category() != null
                && isNotBlank(finding.filePath())
                && finding.line() > 0
                && isNotBlank(finding.suggestedFix());
    }

    private boolean isNotBlank(String value) {
        return value != null && !value.isBlank();
    }

    private int countLines(String content) {
        int lines = 1;
        for (int index = 0; index < content.length(); index++) {
            char current = content.charAt(index);
            if (current == '\r') {
                lines++;
                if (index + 1 < content.length() && content.charAt(index + 1) == '\n') {
                    index++;
                }
            } else if (current == '\n' || current == '\u2028' || current == '\u2029') {
                lines++;
            }
        }
        return lines;
    }

    private boolean hasUnreadableBodyCause(Throwable throwable) {
        for (Throwable cause = throwable; cause != null; cause = cause.getCause()) {
            if (cause instanceof HttpMessageNotReadableException) return true;
        }
        return false;
    }

    private boolean hasTimeoutCause(Throwable throwable) {
        for (Throwable cause = throwable; cause != null; cause = cause.getCause()) {
            if (cause instanceof SocketTimeoutException || cause instanceof HttpTimeoutException) {
                return true;
            }
        }
        return false;
    }
}
