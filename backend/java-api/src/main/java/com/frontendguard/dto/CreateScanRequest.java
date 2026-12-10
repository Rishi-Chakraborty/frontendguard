package com.frontendguard.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateScanRequest(
        @NotEmpty @Size(max = 20) List<@NotNull @Valid ScanFileRequest> files,
        @NotEmpty @Size(max = 5)
        List<@NotBlank @Pattern(regexp = "functional|quality|accessibility|security|performance") String> categories
) {
}
