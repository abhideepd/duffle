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
    private java.util.List<String> savedByUsers = new java.util.ArrayList<>();
    private int savedCount = 0;
    private boolean alreadySavedByYou = false;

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

    public java.util.List<String> getSavedByUsers() {
        return savedByUsers;
    }

    public void setSavedByUsers(java.util.List<String> savedByUsers) {
        this.savedByUsers = savedByUsers != null ? savedByUsers : new java.util.ArrayList<>();
        this.savedCount = this.savedByUsers.size();
    }

    public int getSavedCount() {
        return savedCount;
    }

    public void setSavedCount(int savedCount) {
        this.savedCount = savedCount;
    }

    public boolean isAlreadySavedByYou() {
        return alreadySavedByYou;
    }

    public void setAlreadySavedByYou(boolean alreadySavedByYou) {
        this.alreadySavedByYou = alreadySavedByYou;
    }
}
