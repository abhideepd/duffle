package com.duffle.tag;

import com.duffle.tag.dto.TagResponse;

public class DuplicateTagException extends RuntimeException {

    private final TagResponse existingTag;

    public DuplicateTagException(String message, TagResponse existingTag) {
        super(message);
        this.existingTag = existingTag;
    }

    public TagResponse getExistingTag() {
        return existingTag;
    }
}

