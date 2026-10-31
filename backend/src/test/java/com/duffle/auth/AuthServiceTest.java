package com.duffle.auth;

import com.duffle.auth.dto.AuthResponse;
import com.duffle.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.verify;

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
        assertNull(result.get("devOtp"));

        ArgumentCaptor<SimpleMailMessage> captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(captor.capture());
        SimpleMailMessage sentMessage = captor.getValue();
        assertNotNull(sentMessage);
        assertNotNull(sentMessage.getText());

        Pattern pattern = Pattern.compile("\\b(\\d{6})\\b");
        Matcher matcher = pattern.matcher(sentMessage.getText());
        assertTrue(matcher.find(), "OTP code should be present in the email body");
        String otpCode = matcher.group(1);

        AuthResponse authResponse = authService.verifyOtp(testEmail, otpCode);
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
