package com.frontendguard.dto;

import com.fasterxml.jackson.annotation.JsonValue;

public enum TruncationReason {
    FINDING_LIMIT("finding_limit"),
    WORK_BUDGET("work_budget");

    private final String value;

    TruncationReason(String value) {
        this.value = value;
    }

    @JsonValue
    public String value() {
        return value;
    }
}
