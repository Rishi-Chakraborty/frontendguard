package com.frontendguard.integration;

import com.frontendguard.dto.AnalysisResponse;
import com.frontendguard.dto.AnalysisStatus;
import com.frontendguard.dto.CreateScanRequest;
import com.frontendguard.dto.ScanFileRequest;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class AnalysisEngineClientTest {

    private static final String BASE_URL = "http://analysis.test";
    private MockRestServiceServer mockServer;
    private AnalysisEngineClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        client = new AnalysisEngineClient(builder.baseUrl(BASE_URL).build());
    }

    @Test
    void acceptsCompleteResponseWithMatchingFindingsAndCounts() {
        expect(validResponse());

        AnalysisResponse response = client.analyze(request());

        assertEquals(AnalysisStatus.COMPLETE, response.analysisStatus());
        mockServer.verify();
    }

    @Test
    void acceptsTruncatedResponseWithReason() {
        String response = validResponse()
                .replace("\"analysisStatus\": \"complete\"", "\"analysisStatus\": \"truncated\"")
                .replace("\"truncationReason\": null", "\"truncationReason\": \"finding_limit\"");
        expect(response);

        AnalysisResponse result = client.analyze(request());

        assertEquals(AnalysisStatus.TRUNCATED, result.analysisStatus());
        mockServer.verify();
    }

    @Test
    void rejectsLegacyScanResponseMissingHardenedMetadata() {
        expect("""
                {
                  "scanId": "b508fdbe-1757-49ba-a72e-8cf073e9ffc3",
                  "status": "completed",
                  "summary": {
                    "totalFiles": 1,
                    "totalIssues": 3,
                    "severityCounts": {
                      "critical": 0,
                      "high": 0,
                      "medium": 2,
                      "low": 1
                    }
                  },
                  "findings": [
                    {
                      "id": "accd5088-f8f2-472c-b660-9aca13ba8aa6",
                      "ruleId": "no-console-log",
                      "title": "Console logging left in source",
                      "description": "Console output can expose implementation details and create noise in browser developer tools.",
                      "severity": "low",
                      "category": "quality",
                      "filePath": "src/PastedSource.tsx",
                      "line": 2,
                      "suggestedFix": "Remove the console.log call or use the application's approved logging utility."
                    },
                    {
                      "id": "5cb09c53-33ca-483a-8ec9-6883336669c4",
                      "ruleId": "no-debugger",
                      "title": "Debugger statement left in source",
                      "description": "A debugger statement can pause execution for users when developer tools are open.",
                      "severity": "medium",
                      "category": "quality",
                      "filePath": "src/PastedSource.tsx",
                      "line": 3,
                      "suggestedFix": "Remove the debugger statement before shipping this code."
                    },
                    {
                      "id": "c8325506-55b3-47ba-b024-6b1ae36f3766",
                      "ruleId": "img-alt",
                      "title": "Image is missing alternative text",
                      "description": "An image without an alt attribute may not have an accessible text alternative.",
                      "severity": "medium",
                      "category": "accessibility",
                      "filePath": "src/PastedSource.tsx",
                      "line": 4,
                      "suggestedFix": "Add descriptive alt text, or use alt=\"\" when the image is purely decorative."
                    }
                  ]
                }
                """);
        CreateScanRequest legacyRequest = new CreateScanRequest(
                List.of(new ScanFileRequest(
                        "src/PastedSource.tsx",
                        "\nconsole.log('x');\ndebugger;\n<img src='/x.png' />"
                )),
                List.of("quality", "accessibility")
        );

        AnalysisEngineException exception = assertThrows(
                AnalysisEngineException.class,
                () -> client.analyze(legacyRequest)
        );

        assertEquals("INVALID_ANALYSIS_RESPONSE", exception.errorCode());
        assertEquals(502, exception.statusCode());
        mockServer.verify();
    }

    @Test
    void rejectsFindingForUnsubmittedPath() {
        assertInvalid(validResponse().replace(
                "\"filePath\": \"src/a.ts\"",
                "\"filePath\": \"src/other.ts\""
        ));
    }

    @Test
    void rejectsFindingForUnselectedCategory() {
        assertInvalid(validResponse().replace(
                "\"category\": \"quality\"",
                "\"category\": \"security\""
        ));
    }

    @Test
    void rejectsLineNumberBeyondSubmittedFile() {
        assertInvalid(validResponse().replace("\"line\": 2", "\"line\": 3"));
    }

    @Test
    void rejectsMissingRequiredFindingField() {
        assertInvalid(validResponse().replace("\"title\": \"Console logging\",", ""));
    }

    @Test
    void rejectsSeverityCountsThatDoNotMatchFindings() {
        assertInvalid(validResponse().replace("\"low\": 1", "\"low\": 0"));
    }

    @Test
    void rejectsInconsistentTruncationMetadata() {
        assertInvalid(validResponse().replace(
                "\"truncationReason\": null",
                "\"truncationReason\": \"work_budget\""
        ));
    }

    @Test
    void mapsMalformedJsonResponseToControlledInvalidResponse() {
        expect("{ malformed");

        AnalysisEngineException exception = assertThrows(
                AnalysisEngineException.class,
                () -> client.analyze(request())
        );

        assertEquals("INVALID_ANALYSIS_RESPONSE", exception.errorCode());
        assertEquals(502, exception.statusCode());
        mockServer.verify();
    }

    @Test
    void mapsConnectionRefusalToUnavailable() throws Exception {
        int unusedPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            unusedPort = socket.getLocalPort();
        }
        AnalysisEngineClient refusingClient = createJdkClient(
                "http://127.0.0.1:" + unusedPort,
                Duration.ofSeconds(1),
                Duration.ofMillis(200)
        );

        AnalysisEngineException exception = assertThrows(
                AnalysisEngineException.class,
                () -> refusingClient.analyze(request())
        );

        assertEquals("ANALYSIS_ENGINE_UNAVAILABLE", exception.errorCode());
        assertEquals(502, exception.statusCode());
    }

    @Test
    void mapsEngineReadTimeoutToGatewayTimeout() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/analyze", exchange -> {
            try {
                Thread.sleep(500);
                byte[] body = validResponse().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
            } catch (IOException ignored) {
                // The client closes the connection after its configured read timeout.
            } finally {
                exchange.close();
            }
        });
        server.start();

        try {
            AnalysisEngineClient slowClient = createJdkClient(
                    "http://127.0.0.1:" + server.getAddress().getPort(),
                    Duration.ofSeconds(1),
                    Duration.ofMillis(100)
            );
            AnalysisEngineException exception = assertThrows(
                    AnalysisEngineException.class,
                    () -> slowClient.analyze(request())
            );
            assertEquals("ANALYSIS_ENGINE_TIMEOUT", exception.errorCode());
            assertEquals(504, exception.statusCode());
        } finally {
            server.stop(0);
        }
    }

    private AnalysisEngineClient createJdkClient(
            String baseUrl,
            Duration connectTimeout,
            Duration readTimeout
    ) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(connectTimeout)
                .build();
        JdkClientHttpRequestFactory requestFactory =
                new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(readTimeout);
        RestClient restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
        return new AnalysisEngineClient(restClient);
    }

    private void assertInvalid(String response) {
        expect(response);
        AnalysisEngineException exception = assertThrows(
                AnalysisEngineException.class,
                () -> client.analyze(request())
        );
        assertEquals("INVALID_ANALYSIS_RESPONSE", exception.errorCode());
        assertEquals(502, exception.statusCode());
        mockServer.verify();
    }

    private void expect(String response) {
        mockServer.expect(requestTo(BASE_URL + "/analyze"))
                .andRespond(withSuccess(response, MediaType.APPLICATION_JSON));
    }

    private CreateScanRequest request() {
        return new CreateScanRequest(
                List.of(new ScanFileRequest(
                        "src/a.ts",
                        "const a = 1;\nconsole.log('x');"
                )),
                List.of("quality")
        );
    }

    private String validResponse() {
        return """
                {
                  "analysisStatus": "complete",
                  "truncationReason": null,
                  "summary": {
                    "totalFiles": 1,
                    "filesAnalyzed": 1,
                    "totalIssues": 1,
                    "severityCounts": {
                      "critical": 0,
                      "high": 0,
                      "medium": 0,
                      "low": 1
                    }
                  },
                  "findings": [{
                    "id": "finding-1",
                    "ruleId": "no-console-log",
                    "title": "Console logging",
                    "description": "Console output creates noise.",
                    "severity": "low",
                    "category": "quality",
                    "filePath": "src/a.ts",
                    "line": 2,
                    "suggestedFix": "Remove the console.log call."
                  }]
                }
                """;
    }
}
