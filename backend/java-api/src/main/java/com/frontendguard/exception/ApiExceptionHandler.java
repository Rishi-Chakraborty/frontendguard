package com.frontendguard.exception;

import com.frontendguard.dto.ApiErrorResponse;
import com.frontendguard.integration.AnalysisEngineException;
import com.frontendguard.service.InvalidScanRequestException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiErrorResponse> handleValidation(
            MethodArgumentNotValidException exception
    ) {
        String message = exception.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(error -> error.getField() + " " + error.getDefaultMessage())
                .orElse("Scan request is invalid.");
        return error(HttpStatus.BAD_REQUEST, "INVALID_SCAN_REQUEST", message);
    }

    @ExceptionHandler(InvalidScanRequestException.class)
    public ResponseEntity<ApiErrorResponse> handleInvalidScan(
            InvalidScanRequestException exception
    ) {
        return error(
                HttpStatus.BAD_REQUEST,
                "INVALID_SCAN_REQUEST",
                exception.getMessage()
        );
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiErrorResponse> handleUnreadableRequest() {
        return error(
                HttpStatus.BAD_REQUEST,
                "INVALID_SCAN_REQUEST",
                "Request body must contain a valid scan request."
        );
    }

    @ExceptionHandler(AnalysisEngineException.class)
    public ResponseEntity<ApiErrorResponse> handleAnalysisEngine(
            AnalysisEngineException exception
    ) {
        HttpStatus status = HttpStatus.valueOf(exception.statusCode());
        return error(status, exception.errorCode(), exception.getMessage());
    }

    private ResponseEntity<ApiErrorResponse> error(
            HttpStatus status,
            String code,
            String message
    ) {
        return ResponseEntity.status(status)
                .body(new ApiErrorResponse(new ApiErrorResponse.ErrorDetail(code, message)));
    }
}
