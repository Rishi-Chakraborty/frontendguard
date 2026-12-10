package com.frontendguard.integration;

public class AnalysisEngineException extends RuntimeException {

    private final int statusCode;
    private final String errorCode;

    public AnalysisEngineException(int statusCode, String errorCode, String message) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
    }

    public AnalysisEngineException(
            int statusCode,
            String errorCode,
            String message,
            Throwable cause
    ) {
        super(message, cause);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
    }

    public int statusCode() {
        return statusCode;
    }

    public String errorCode() {
        return errorCode;
    }
}
