package com.duffle.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.Objects;

@Entity
@Table(
    name = "tags",
    uniqueConstraints = @UniqueConstraint(name = "uk_tags_user_name", columnNames = {"user_id", "name"})
)
public class Tag {

    public static final String DEFAULT_TAG_NAME = "general";
    public static final String PRIVATE_TAG_NAME = "private";
    public static final int MAX_NAME_LENGTH = 40;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public Tag() {}

    public Tag(Long userId, String name) {
        this.userId = userId;
        setName(name);
        this.createdAt = LocalDateTime.now();
    }

    public static String normalizeName(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.trim()
                .replaceAll("^#+", "")
                .trim()
                .toLowerCase();
    }

    public static boolean containsWhitespace(String value) {
        return value != null && value.chars().anyMatch(Character::isWhitespace);
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        String normalized = normalizeName(name);
        if (containsWhitespace(normalized)) {
            throw new IllegalArgumentException("Tags cannot contain spaces");
        }
        this.name = normalized;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public boolean isDefault() {
        return DEFAULT_TAG_NAME.equals(this.name);
    }

    public boolean isPrivateTag() {
        return PRIVATE_TAG_NAME.equals(this.name);
    }

    public boolean isSystem() {
        return isDefault() || isPrivateTag();
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Tag other)) return false;
        return Objects.equals(userId, other.userId) && Objects.equals(name, other.name);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, name);
    }
}

