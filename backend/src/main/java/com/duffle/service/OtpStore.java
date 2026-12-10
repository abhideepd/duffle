package com.duffle.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class OtpStore {

    private static final Logger log = LoggerFactory.getLogger(OtpStore.class);

    private static class OtpEntry {
        final String code;
        final Instant expiresAt;

        OtpEntry(String code, Instant expiresAt) {
            this.code = code;
            this.expiresAt = expiresAt;
        }
    }

    private final Map<String, OtpEntry> otpMap = new ConcurrentHashMap<>();
    private final Random random = new Random();

    public String generateOtp(String email) {
        String cleanEmail = email.toLowerCase().trim();
        String code = String.format("%06d", random.nextInt(1000000));
        Instant expiresAt = Instant.now().plusSeconds(300); // 5 minutes
        otpMap.put(cleanEmail, new OtpEntry(code, expiresAt));
        log.info("Generated new OTP for [{}] expiring at {}", cleanEmail, expiresAt);
        return code;
    }

    public boolean validateOtp(String email, String code) {
        String key = email.toLowerCase().trim();
        OtpEntry entry = otpMap.get(key);
        if (entry == null) {
            log.warn("OTP validation failed for [{}]: No active OTP found.", key);
            return false;
        }
        if (Instant.now().isAfter(entry.expiresAt)) {
            otpMap.remove(key);
            log.warn("OTP validation failed for [{}]: Code expired.", key);
            return false;
        }
        boolean isValid = entry.code.equals(code.trim());
        if (isValid) {
            otpMap.remove(key); // single use
            log.info("OTP validation successful for [{}]. Code consumed.", key);
        } else {
            log.warn("OTP validation failed for [{}]: Mismatched code.", key);
        }
        return isValid;
    }
}

