package com.duffle.post.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.List;

public class CreatePostRequest {

    @NotBlank(message = "URL is required")
    private String url;

    private List<String> tags;

    public CreatePostRequest() {}

    public CreatePostRequest(String url) {
        this.url = url;
    }

    public CreatePostRequest(String url, List<String> tags) {
        this.url = url;
        this.tags = tags;
    }

    public String getUrl() {
        return url;
    }

    public void setUrl(String url) {
        this.url = url;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }
}
