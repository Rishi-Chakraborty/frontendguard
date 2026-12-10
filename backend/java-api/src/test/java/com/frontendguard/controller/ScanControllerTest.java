package com.frontendguard.controller;

import com.frontendguard.dto.AnalysisStatus;
import com.frontendguard.dto.FindingSeverity;
import com.frontendguard.dto.ScanCategory;
import com.frontendguard.dto.ScanFinding;
import com.frontendguard.dto.ScanResponse;
import com.frontendguard.dto.ScanSummary;
import com.frontendguard.dto.SeverityCounts;
import com.frontendguard.dto.TruncationReason;
import com.frontendguard.integration.AnalysisEngineException;
import com.frontendguard.service.ScanService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class ScanControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ScanService scanService;

    @Test
    void createsScanAndReturnsStructuredFindings() throws Exception {
        ScanFinding finding = new ScanFinding(
                "finding-1",
                "img-alt",
                "Image is missing alternative text",
                "An image without alt text may not have an accessible text alternative.",
                FindingSeverity.MEDIUM,
                ScanCategory.ACCESSIBILITY,
                "src/App.tsx",
                4,
                "Add descriptive alt text or an empty alt attribute for decorative images."
        );
        when(scanService.createScan(any())).thenReturn(
                new ScanResponse(
                        UUID.fromString("6d50629e-0388-41dd-8315-42ed6e7c6516"),
                        "completed",
                        AnalysisStatus.COMPLETE,
                        null,
                        new ScanSummary(
                                1,
                                1,
                                1,
                                new SeverityCounts(0, 0, 1, 0)
                        ),
                        List.of(finding)
                )
        );

        mockMvc.perform(post("/api/scans")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "files": [{"path":"src/App.tsx","content":"<img src='/logo.svg' />"}],
                                  "categories": ["accessibility"]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scanId").value("6d50629e-0388-41dd-8315-42ed6e7c6516"))
                .andExpect(jsonPath("$.status").value("completed"))
                .andExpect(jsonPath("$.analysisStatus").value("complete"))
                .andExpect(jsonPath("$.truncationReason").value(nullValue()))
                .andExpect(jsonPath("$.summary.totalFiles").value(1))
                .andExpect(jsonPath("$.summary.filesAnalyzed").value(1))
                .andExpect(jsonPath("$.summary.severityCounts.medium").value(1))
                .andExpect(jsonPath("$.findings[0].ruleId").value("img-alt"))
                .andExpect(jsonPath("$.findings[0].category").value("accessibility"))
                .andExpect(jsonPath("$.findings[0].line").value(4));
    }

    @Test
    void rejectsEmptyFilesWithoutCallingAnalysisEngine() throws Exception {
        mockMvc.perform(post("/api/scans")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"files":[],"categories":["quality"]}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("INVALID_SCAN_REQUEST"));

        verify(scanService, never()).createScan(any());
    }

    @Test
    void reportsAnalysisEngineUnavailable() throws Exception {
        when(scanService.createScan(any())).thenThrow(
                new AnalysisEngineException(
                        502,
                        "ANALYSIS_ENGINE_UNAVAILABLE",
                        "The analysis engine is unavailable."
                )
        );

        mockMvc.perform(post("/api/scans")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "files": [{"path":"src/App.tsx","content":"const App = () => <main />;"}],
                                  "categories": ["quality"]
                                }
                                """))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error.code").value("ANALYSIS_ENGINE_UNAVAILABLE"));
    }

    @Test
    void preservesTruncationMetadata() throws Exception {
        when(scanService.createScan(any())).thenReturn(
                new ScanResponse(
                        UUID.fromString("6d50629e-0388-41dd-8315-42ed6e7c6516"),
                        "completed",
                        AnalysisStatus.TRUNCATED,
                        TruncationReason.FINDING_LIMIT,
                        new ScanSummary(1, 1, 1, new SeverityCounts(0, 0, 0, 1)),
                        List.of(new ScanFinding(
                                "finding-1",
                                "no-console-log",
                                "Console logging left in source",
                                "Console output creates noise.",
                                FindingSeverity.LOW,
                                ScanCategory.QUALITY,
                                "src/App.tsx",
                                1,
                                "Remove the console.log call."
                        ))
                )
        );

        mockMvc.perform(post("/api/scans")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "files": [{"path":"src/App.tsx","content":"console.log('x');"}],
                                  "categories": ["quality"]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.analysisStatus").value("truncated"))
                .andExpect(jsonPath("$.truncationReason").value("finding_limit"));
    }
}
