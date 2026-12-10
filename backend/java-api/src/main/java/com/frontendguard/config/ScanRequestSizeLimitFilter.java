package com.frontendguard.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.frontendguard.dto.ApiErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ScanRequestSizeLimitFilter extends OncePerRequestFilter {

    public static final int MAX_REQUEST_BYTES = 5 * 1024 * 1024;
    private static final int COPY_BUFFER_BYTES = 8 * 1024;

    private final ObjectMapper objectMapper;

    public ScanRequestSizeLimitFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (!"POST".equals(request.getMethod())
                || !"/api/scans".equals(request.getServletPath())) {
            filterChain.doFilter(request, response);
            return;
        }

        if (request.getContentLengthLong() > MAX_REQUEST_BYTES) {
            rejectOversizedRequest(response);
            return;
        }

        byte[] body = readAtMostLimitPlusOne(request);
        if (body.length > MAX_REQUEST_BYTES) {
            rejectOversizedRequest(response);
            return;
        }

        filterChain.doFilter(new CachedBodyRequest(request, body), response);
    }

    private byte[] readAtMostLimitPlusOne(HttpServletRequest request) throws IOException {
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        ServletInputStream input = request.getInputStream();
        byte[] buffer = new byte[COPY_BUFFER_BYTES];
        int remaining = MAX_REQUEST_BYTES + 1;
        while (remaining > 0) {
            int bytesRead = input.read(buffer, 0, Math.min(buffer.length, remaining));
            if (bytesRead < 0) break;
            if (bytesRead == 0) continue;
            body.write(buffer, 0, bytesRead);
            remaining -= bytesRead;
        }
        return body.toByteArray();
    }

    private void rejectOversizedRequest(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
        response.setContentType("application/json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(
                response.getOutputStream(),
                new ApiErrorResponse(new ApiErrorResponse.ErrorDetail(
                        "REQUEST_TOO_LARGE",
                        "Scan request body must not exceed 5 MiB."
                ))
        );
    }

    private static final class CachedBodyRequest extends HttpServletRequestWrapper {
        private final byte[] body;

        private CachedBodyRequest(HttpServletRequest request, byte[] body) {
            super(request);
            this.body = body;
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream input = new ByteArrayInputStream(body);
            return new ServletInputStream() {
                @Override
                public int read() {
                    return input.read();
                }

                @Override
                public boolean isFinished() {
                    return input.available() == 0;
                }

                @Override
                public boolean isReady() {
                    return true;
                }

                @Override
                public void setReadListener(ReadListener readListener) {
                    throw new IllegalStateException("Asynchronous body reads are not supported.");
                }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(
                    getInputStream(),
                    StandardCharsets.UTF_8
            ));
        }
    }
}
