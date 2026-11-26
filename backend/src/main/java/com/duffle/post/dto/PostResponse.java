package com.duffle.post.dto;

import com.duffle.post.Platform;
import com.duffle.post.Post;

import java.time.LocalDateTime;

public class PostResponse {

    private Long id;
    private Long userId;
    private String url;
    private Platform platform;
    private String title;
    private String author;
    private String description;
    private String thumbnailUrl;
    private String contentHtml;
    private LocalDateTime createdAt;

    public PostResponse() {}

    public PostResponse(Post post) {
        this.id = post.getId();
        this.userId = post.getUserId();
        this.url = post.getUrl();
        Platform p = post.getPlatform();
        if (p == Platform.OTHER && this.url != null) {
            String u = this.url.toLowerCase();
            if (u.contains("facebook.com") || u.contains("fb.watch") || u.contains("fb.com")) {
                p = Platform.FACEBOOK;
            } else if (u.contains("instagram.com") || u.contains("instagr.am")) {
                p = Platform.INSTAGRAM;
            } else if (u.contains("amazon.") || u.contains("amzn.to") || u.contains("amzn.in")) {
                p = Platform.AMAZON;
            } else if (u.contains("flipkart.com") || u.contains("dl.flipkart.com") || u.contains("fkrt.it") || u.contains("fkrt.co")) {
                p = Platform.FLIPKART;
            }
        }
        this.platform = p;
        this.title = post.getTitle();
        this.author = post.getAuthor();
        this.description = post.getDescription();
        this.thumbnailUrl = post.getThumbnailUrl();
        this.contentHtml = post.getContentHtml();
        this.createdAt = post.getCreatedAt();
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public String getUrl() {
        return url;
    }

    public Platform getPlatform() {
        return platform;
    }

    public String getTitle() {
        return title;
    }

    public String getAuthor() {
        return author;
    }

    public String getDescription() {
        return description;
    }

    public String getThumbnailUrl() {
        return thumbnailUrl;
    }

    public String getContentHtml() {
        return contentHtml;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
