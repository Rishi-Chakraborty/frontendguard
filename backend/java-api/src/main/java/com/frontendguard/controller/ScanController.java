package com.frontendguard.controller;

import com.frontendguard.dto.CreateScanRequest;
import com.frontendguard.dto.ScanResponse;
import com.frontendguard.service.ScanService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/scans")
public class ScanController {

    private final ScanService scanService;

    public ScanController(ScanService scanService) {
        this.scanService = scanService;
    }

    @PostMapping
    public ScanResponse createScan(@Valid @RequestBody CreateScanRequest request) {
        return scanService.createScan(request);
    }
}
