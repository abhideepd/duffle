package com.duffle.auth;

import com.duffle.auth.dto.AuthResponse;
import com.duffle.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class AuthServiceTest {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @MockBean
    private JavaMailSender mailSender;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
    }

    @Test
    void testRequestAndVerifyOtp() {
        String testEmail = "testuser@example.com";
        Map<String, Object> result = authService.requestOtp(testEmail);
        assertNotNull(result.get("message"));

        String devOtp = (String) result.get("devOtp");
        assertNotNull(devOtp);
        assertEquals(6, devOtp.length());

        AuthResponse authResponse = authService.verifyOtp(testEmail, devOtp);
        assertNotNull(authResponse);
        assertNotNull(authResponse.getToken());
        assertEquals(testEmail.toLowerCase(), authResponse.getEmail());
    }

    @Test
    void testInvalidOtpFails() {
        String testEmail = "fail@example.com";
        authService.requestOtp(testEmail);

        assertThrows(IllegalArgumentException.class, () -> {
            authService.verifyOtp(testEmail, "000000");
        });
    }
}
