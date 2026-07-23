package com.duffle.post.dto;

import com.duffle.post.Platform;

public class ParsePreviewResponse {

    private String url;
    private Platform platform;
    private String title;
    private String author;
    private String description;
    private String thumbnailUrl;
    private String contentHtml;

    public ParsePreviewResponse() {}

    public ParsePreviewResponse(String url, Platform platform, String title, String author,
                                String description, String thumbnailUrl, String contentHtml) {
        this.url = url;
        this.platform = platform;
        this.title = title;
        this.author = author;
        this.description = description;
        this.thumbnailUrl = thumbnailUrl;
        this.contentHtml = contentHtml;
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
}
