package com.duffle.post.dto;

import jakarta.validation.constraints.NotBlank;

public class CreatePostRequest {

    @NotBlank(message = "URL is required")
    private String url;

    public CreatePostRequest() {}

    public CreatePostRequest(String url) {
        this.url = url;
    }

    public String getUrl() {
        return url;
    }

    public void setUrl(String url) {
        this.url = url;
    }
}
