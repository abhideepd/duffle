package com.duffle.controller;

import com.duffle.service.AuthService;
import com.duffle.dto.AuthResponse;
import com.duffle.dto.OtpRequest;
import com.duffle.dto.OtpVerifyRequest;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/otp/request")
    public ResponseEntity<Map<String, Object>> requestOtp(@Valid @RequestBody OtpRequest request) {
        log.info("Received HTTP POST /api/auth/otp/request for email [{}]", request.getEmail());
        Map<String, Object> response = authService.requestOtp(request.getEmail());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/otp/verify")
    public ResponseEntity<?> verifyOtp(@Valid @RequestBody OtpVerifyRequest request) {
        log.info("Received HTTP POST /api/auth/otp/verify for email [{}]", request.getEmail());
        try {
            AuthResponse response = authService.verifyOtp(request.getEmail(), request.getCode());
            log.info("OTP successfully verified via Controller for email [{}]", request.getEmail());
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            log.warn("OTP verification rejected in Controller for email [{}]: {}", request.getEmail(), e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}

