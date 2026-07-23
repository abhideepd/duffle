package com.duffle.auth;

import org.springframework.stereotype.Component;
import java.time.Instant;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class OtpStore {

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
        String code = String.format("%06d", random.nextInt(1000000));
        Instant expiresAt = Instant.now().plusSeconds(300); // 5 minutes
        otpMap.put(email.toLowerCase().trim(), new OtpEntry(code, expiresAt));
        return code;
    }

    public boolean validateOtp(String email, String code) {
        String key = email.toLowerCase().trim();
        OtpEntry entry = otpMap.get(key);
        if (entry == null) {
            return false;
        }
        if (Instant.now().isAfter(entry.expiresAt)) {
            otpMap.remove(key);
            return false;
        }
        boolean isValid = entry.code.equals(code.trim());
        if (isValid) {
            otpMap.remove(key); // single use
        }
        return isValid;
    }
}
