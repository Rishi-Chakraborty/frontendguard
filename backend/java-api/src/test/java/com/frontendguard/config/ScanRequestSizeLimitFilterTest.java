package com.frontendguard.config;

import com.frontendguard.dto.AnalysisStatus;
import com.frontendguard.dto.ScanResponse;
import com.frontendguard.dto.ScanSummary;
import com.frontendguard.dto.SeverityCounts;
import com.frontendguard.service.ScanService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ScanRequestSizeLimitFilterTest {

    private static final String VALID_JSON =
            "{\"files\":[{\"path\":\"src/a.ts\",\"content\":\"x\"}],\"categories\":[\"quality\"]}";

    @LocalServerPort
    private int port;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    @MockitoBean
    private ScanService scanService;

    @Test
    void acceptsRequestJustBelowTheLimit() throws Exception {
        when(scanService.createScan(any())).thenReturn(completedScan());
        String body = paddedBody(ScanRequestSizeLimitFilter.MAX_REQUEST_BYTES - 1);

        HttpResponse<String> response = send(body, false);

        assertEquals(200, response.statusCode());
        verify(scanService).createScan(any());
    }

    @Test
    void rejectsOversizedContentLengthBeforeCallingTheService() throws Exception {
        String body = paddedBody(ScanRequestSizeLimitFilter.MAX_REQUEST_BYTES + 1);

        HttpResponse<String> response = send(body, false);

        assertEquals(413, response.statusCode());
        assertTrue(response.body().contains("\"code\":\"REQUEST_TOO_LARGE\""));
        verify(scanService, never()).createScan(any());
    }

    @Test
    void rejectsOversizedChunkedBodyBeforeCallingTheService() throws Exception {
        String body = paddedBody(ScanRequestSizeLimitFilter.MAX_REQUEST_BYTES + 1);

        HttpResponse<String> response = send(body, true);

        assertEquals(413, response.statusCode());
        assertTrue(response.body().contains("\"code\":\"REQUEST_TOO_LARGE\""));
        verify(scanService, never()).createScan(any());
    }

    private HttpResponse<String> send(String body, boolean unknownLength) throws Exception {
        HttpRequest.BodyPublisher publisher = unknownLength
                ? HttpRequest.BodyPublishers.ofInputStream(
                        () -> new java.io.ByteArrayInputStream(
                                body.getBytes(StandardCharsets.UTF_8)
                        )
                )
                : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8);
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://127.0.0.1:" + port + "/api/scans"))
                .header("Content-Type", "application/json")
                .version(HttpClient.Version.HTTP_1_1)
                .POST(publisher)
                .build();
        return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private String paddedBody(int byteLength) {
        byte[] base = VALID_JSON.getBytes(StandardCharsets.UTF_8);
        return VALID_JSON + " ".repeat(byteLength - base.length);
    }

    private ScanResponse completedScan() {
        return new ScanResponse(
                UUID.fromString("6d50629e-0388-41dd-8315-42ed6e7c6516"),
                "completed",
                AnalysisStatus.COMPLETE,
                null,
                new ScanSummary(1, 1, 0, SeverityCounts.empty()),
                List.of()
        );
    }
}
