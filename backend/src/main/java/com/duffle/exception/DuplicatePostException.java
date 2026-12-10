package com.duffle.exception;

public class DuplicatePostException extends RuntimeException {

    private final Long existingPostId;

    public DuplicatePostException(String message, Long existingPostId) {
        super(message);
        this.existingPostId = existingPostId;
    }

    public Long getExistingPostId() {
        return existingPostId;
    }
}
