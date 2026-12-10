package com.frontendguard.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ScanFileRequest(
        @NotBlank @Size(max = 500) String path,
        @NotBlank @Size(max = 1_048_576) String content
) {
}
