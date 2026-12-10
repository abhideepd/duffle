package com.duffle.post;

import com.duffle.tag.Tag;
import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "posts")
public class Post {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(length = 100)
    private String savedByUsername;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String url;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Platform platform;

    @Column(nullable = false, length = 512)
    private String title;

    @Column(length = 256)
    private String author;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String thumbnailUrl;

    @Column(columnDefinition = "TEXT")
    private String contentHtml;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "post_tags",
        joinColumns = @JoinColumn(name = "post_id"),
        inverseJoinColumns = @JoinColumn(name = "tag_id")
    )
    @BatchSize(size = 50)
    private Set<Tag> tags = new LinkedHashSet<>();

    public Post() {}

    public Post(Long userId, String url, Platform platform, String title, String author,
                String description, String thumbnailUrl, String contentHtml) {
        this(userId, null, url, platform, title, author, description, thumbnailUrl, contentHtml);
    }

    public Post(Long userId, String savedByUsername, String url, Platform platform, String title, String author,
                String description, String thumbnailUrl, String contentHtml) {
        this.userId = userId;
        this.savedByUsername = savedByUsername;
        this.url = url != null ? url.trim() : null;
        this.platform = platform;
        this.title = sanitizeTitle(title);
        this.author = truncate(author, 256);
        this.description = description;
        this.thumbnailUrl = thumbnailUrl != null ? thumbnailUrl.trim() : null;
        this.contentHtml = contentHtml;
        this.createdAt = LocalDateTime.now();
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

    public String getSavedByUsername() {
        return savedByUsername;
    }

    public void setSavedByUsername(String savedByUsername) {
        this.savedByUsername = savedByUsername;
    }

    public String getUrl() {
        return url;
    }

    public void setUrl(String url) {
        this.url = url != null ? url.trim() : null;
    }

    public Platform getPlatform() {
        return platform;
    }

    public void setPlatform(Platform platform) {
        this.platform = platform;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = sanitizeTitle(title);
    }

    public String getAuthor() {
        return author;
    }

    public void setAuthor(String author) {
        this.author = truncate(author, 256);
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getThumbnailUrl() {
        return thumbnailUrl;
    }

    public void setThumbnailUrl(String thumbnailUrl) {
        this.thumbnailUrl = thumbnailUrl != null ? thumbnailUrl.trim() : null;
    }

    public String getContentHtml() {
        return contentHtml;
    }

    public void setContentHtml(String contentHtml) {
        this.contentHtml = contentHtml;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public Set<Tag> getTags() {
        return tags;
    }

    public void setTags(Set<Tag> tags) {
        this.tags = tags != null ? tags : new LinkedHashSet<>();
    }

    private static String sanitizeTitle(String t) {
        if (t == null || t.isBlank()) {
            return "Untitled Post";
        }
        String trimmed = t.trim();
        if (trimmed.length() > 500) {
            return trimmed.substring(0, 497) + "...";
        }
        return trimmed;
    }

    private static String truncate(String s, int maxLen) {
        if (s == null) {
            return null;
        }
        String trimmed = s.trim();
        if (trimmed.length() > maxLen) {
            return trimmed.substring(0, maxLen);
        }
        return trimmed;
    }
}
