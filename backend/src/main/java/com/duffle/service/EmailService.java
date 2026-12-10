package com.duffle.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    // @Value("${app.mail.from:noreply@duffle.com}")
    @Value("${app.mail.from:welcome@rel8.fyi}")
    private String fromAddress;

    @Value("${app.mail.enabled:true}")
    private boolean mailEnabled;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    @jakarta.annotation.PostConstruct
    public void init() {
        log.info("EmailService initialized. Mail enabled: {}, From: {}", mailEnabled, fromAddress);
    }

    public void sendOtpEmail(String toEmail, String otpCode) {
        if (!mailEnabled) {
            log.info("Email delivery is disabled via app.mail.enabled config.");
            return;
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromAddress);
            message.setTo(toEmail);
            // --- Previous Duffle template (archived as comment) ---
            // message.setSubject("Your Duffle Verification Code");
            // message.setText(
            //         "Hello,\n\n" +
            //                 "Your OTP code for Duffle authentication is: " + otpCode + "\n\n" +
            //                 "This code will expire in 5 minutes. If you did not request this, please ignore this email.\n\n"
            //                 +
            //                 "Best regards,\n" +
            //                 "The Duffle Team");

            // --- Updated rel8 template ---
            message.setSubject("Your rel8 Verification Code");
            message.setText(
                    "Hello,\n\n" +
                            "Your OTP code for rel8 authentication is: " + otpCode + "\n\n" +
                            "This code will expire in 5 minutes. If you did not request this, please ignore this email.\n\n"
                            +
                            "Best regards,\n" +
                            "The rel8 Team");

            log.info("Attempting to dispatch OTP email to {} via sender [{}]...", toEmail, fromAddress);
            mailSender.send(message);
            log.info("📧 OTP email successfully sent to {}", toEmail);
        } catch (Exception e) {
            log.warn("⚠️ Failed to send OTP email to {}: {}", toEmail, e.getMessage(), e);
            // Intentionally swallowed so failure to send email (e.g. SMTP unavailable in
            // dev) does not break auth workflow
        }
    }
}
