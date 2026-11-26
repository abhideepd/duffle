package com.duffle.post.dto;

import java.time.LocalDateTime;
import java.util.List;

public class UserProfileResponse {

    private String username;
    private long totalSaved;
    private LocalDateTime memberSince;
    private List<PostResponse> posts;

    public UserProfileResponse() {}

    public UserProfileResponse(String username, long totalSaved, LocalDateTime memberSince, List<PostResponse> posts) {
        this.username = username;
        this.totalSaved = totalSaved;
        this.memberSince = memberSince;
        this.posts = posts;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public long getTotalSaved() {
        return totalSaved;
    }

    public void setTotalSaved(long totalSaved) {
        this.totalSaved = totalSaved;
    }

    public LocalDateTime getMemberSince() {
        return memberSince;
    }

    public void setMemberSince(LocalDateTime memberSince) {
        this.memberSince = memberSince;
    }

    public List<PostResponse> getPosts() {
        return posts;
    }

    public void setPosts(List<PostResponse> posts) {
        this.posts = posts;
    }
}
