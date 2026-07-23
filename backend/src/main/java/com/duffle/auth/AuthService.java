package com.duffle.auth;

import com.duffle.auth.dto.AuthResponse;
import com.duffle.security.JwtUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final OtpStore otpStore;
    private final JwtUtil jwtUtil;

    @Value("${app.dev-mode:true}")
    private boolean devMode;

    public AuthService(UserRepository userRepository, OtpStore otpStore, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.otpStore = otpStore;
        this.jwtUtil = jwtUtil;
    }

    public Map<String, Object> requestOtp(String email) {
        String cleanEmail = email.toLowerCase().trim();
        String code = otpStore.generateOtp(cleanEmail);

        // System output / log for easy testing
        System.out.println("=================================================");
        System.out.println("🔐 OTP Code generated for " + cleanEmail + ": " + code);
        System.out.println("=================================================");

        Map<String, Object> result = new HashMap<>();
        result.put("message", "OTP sent successfully to " + cleanEmail);
        if (devMode) {
            result.put("devOtp", code); // Included in dev mode for easy testing
        }
        return result;
    }

    public AuthResponse verifyOtp(String email, String code) {
        String cleanEmail = email.toLowerCase().trim();
        boolean isValid = otpStore.validateOtp(cleanEmail, code);

        if (!isValid) {
            throw new IllegalArgumentException("Invalid or expired OTP code.");
        }

        User user = userRepository.findByEmail(cleanEmail)
                .orElseGet(() -> userRepository.save(new User(cleanEmail)));

        String token = jwtUtil.generateToken(user.getEmail(), user.getId());
        return new AuthResponse(token, user.getEmail(), user.getId());
    }
}
