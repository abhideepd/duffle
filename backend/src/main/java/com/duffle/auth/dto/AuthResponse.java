package com.duffle.auth.dto;

public class AuthResponse {

    private String token;
    private String email;
    private Long userId;
    private String username;

    public AuthResponse() {}

    public AuthResponse(String token, String email, Long userId) {
        this.token = token;
        this.email = email;
        this.userId = userId;
        this.username = extractUsername(email);
    }

    public AuthResponse(String token, String email, Long userId, String username) {
        this.token = token;
        this.email = email;
        this.userId = userId;
        this.username = username != null ? username : extractUsername(email);
    }

    private static String extractUsername(String email) {
        if (email == null) return "";
        int atIndex = email.indexOf('@');
        return atIndex > 0 ? email.substring(0, atIndex) : email;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
        this.username = extractUsername(email);
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }
}

