package com.frontendguard.dto;

import com.fasterxml.jackson.annotation.JsonValue;

public enum FindingSeverity {
    CRITICAL("critical"),
    HIGH("high"),
    MEDIUM("medium"),
    LOW("low");

    private final String value;

    FindingSeverity(String value) {
        this.value = value;
    }

    @JsonValue
    public String value() {
        return value;
    }
}
