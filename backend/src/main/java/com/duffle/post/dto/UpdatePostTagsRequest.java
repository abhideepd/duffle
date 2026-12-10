package com.duffle.post.dto;

import java.util.List;

public class UpdatePostTagsRequest {

    private List<String> tags;

    public UpdatePostTagsRequest() {}

    public UpdatePostTagsRequest(List<String> tags) {
        this.tags = tags;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }
}

