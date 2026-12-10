package com.duffle.tag.dto;

import com.duffle.tag.Tag;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;

public class TagResponse {

    private Long id;
    private String name;
    private boolean isDefault;
    private boolean isSystem;
    private long postCount;
    private LocalDateTime createdAt;

    public TagResponse() {}

    public TagResponse(Tag tag, long postCount) {
        this(tag, postCount, tag.isDefault());
    }

    public TagResponse(Tag tag, long postCount, boolean isDefault) {
        this.id = tag.getId();
        this.name = tag.getName();
        this.isDefault = isDefault;
        this.isSystem = tag.isSystem();
        this.postCount = postCount;
        this.createdAt = tag.getCreatedAt();
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    @JsonProperty("isDefault")
    public boolean isDefault() {
        return isDefault;
    }

    @JsonProperty("isSystem")
    public boolean isSystem() {
        return isSystem;
    }

    public long getPostCount() {
        return postCount;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}

