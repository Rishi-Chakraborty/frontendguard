package com.frontendguard.dto;

public record SeverityCounts(
        int critical,
        int high,
        int medium,
        int low
) {
    public static SeverityCounts empty() {
        return new SeverityCounts(0, 0, 0, 0);
    }
}
