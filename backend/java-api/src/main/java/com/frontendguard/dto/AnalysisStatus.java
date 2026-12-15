package com.frontendguard.dto;

import com.fasterxml.jackson.annotation.JsonValue;

public enum AnalysisStatus {
    COMPLETE("complete"),
    TRUNCATED("truncated");

    private final String value;

    AnalysisStatus(String value) {
        this.value = value;
    }

    @JsonValue
    public String value() {
        return value;
    }
}
