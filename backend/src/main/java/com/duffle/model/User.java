package com.duffle.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(unique = true)
    private String username;

    @Column(name = "default_tag", length = 40)
    private String defaultTag = "general";

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public User() {}

    public User(String email) {
        this.email = email.toLowerCase().trim();
        this.username = deriveUsername(this.email);
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getUsername() {
        if (username != null && !username.isBlank()) {
            return username;
        }
        return deriveUsername(this.email);
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public String getDefaultTag() {
        if ("private".equalsIgnoreCase(defaultTag)) {
            return "private";
        }
        return "general";
    }

    public void setDefaultTag(String defaultTag) {
        this.defaultTag = "private".equalsIgnoreCase(defaultTag) ? "private" : "general";
    }

    private static String deriveUsername(String email) {
        if (email == null || email.isBlank()) return "user";
        int atIndex = email.indexOf('@');
        return atIndex > 0 ? email.substring(0, atIndex) : email;
    }
}

