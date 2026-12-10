package com.frontendguard.dto;

import com.fasterxml.jackson.annotation.JsonValue;

public enum ScanCategory {
    FUNCTIONAL("functional"),
    QUALITY("quality"),
    ACCESSIBILITY("accessibility"),
    SECURITY("security"),
    PERFORMANCE("performance");

    private final String value;

    ScanCategory(String value) {
        this.value = value;
    }

    @JsonValue
    public String value() {
        return value;
    }
}
