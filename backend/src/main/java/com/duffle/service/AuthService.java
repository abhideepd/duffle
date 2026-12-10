package com.duffle.service;

import com.duffle.model.User;
import com.duffle.repository.UserRepository;
import com.duffle.dto.AuthResponse;
import com.duffle.security.JwtUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final OtpStore otpStore;
    private final JwtUtil jwtUtil;
    private final EmailService emailService;
    private final TagService tagService;

    public AuthService(UserRepository userRepository,
                       OtpStore otpStore,
                       JwtUtil jwtUtil,
                       EmailService emailService,
                       TagService tagService) {
        this.userRepository = userRepository;
        this.otpStore = otpStore;
        this.jwtUtil = jwtUtil;
        this.emailService = emailService;
        this.tagService = tagService;
    }

    public Map<String, Object> requestOtp(String email) {
        String cleanEmail = email.toLowerCase().trim();
        log.info("Processing OTP request for email [{}]", cleanEmail);

        String code = otpStore.generateOtp(cleanEmail);

        // Send OTP email to the user's email address
        emailService.sendOtpEmail(cleanEmail, code);
        log.info("OTP generated and email dispatch initiated for [{}]", cleanEmail);

        Map<String, Object> result = new HashMap<>();
        result.put("message", "OTP sent successfully to " + cleanEmail);
        return result;
    }

    public AuthResponse verifyOtp(String email, String code) {
        String cleanEmail = email.toLowerCase().trim();
        log.info("Verifying OTP for email [{}]", cleanEmail);

        boolean isValid = otpStore.validateOtp(cleanEmail, code);

        if (!isValid) {
            log.warn("OTP verification failed for email [{}]", cleanEmail);
            throw new IllegalArgumentException("Invalid or expired OTP code.");
        }

        User user = userRepository.findByEmail(cleanEmail)
                .orElseGet(() -> {
                    log.info("Registering new user with email [{}]", cleanEmail);
                    User savedUser = userRepository.save(new User(cleanEmail));
                    tagService.ensureDefaultTag(savedUser.getId());
                    return savedUser;
                });

        tagService.ensureDefaultTag(user.getId());
        log.info("Successfully authenticated user [userId={}, email={}]", user.getId(), user.getEmail());

        String token = jwtUtil.generateToken(user.getEmail(), user.getId());
        return new AuthResponse(token, user.getEmail(), user.getId());
    }
}

