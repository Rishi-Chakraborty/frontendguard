package com.frontendguard.service;

public class InvalidScanRequestException extends RuntimeException {
    public InvalidScanRequestException(String message) {
        super(message);
    }
}
