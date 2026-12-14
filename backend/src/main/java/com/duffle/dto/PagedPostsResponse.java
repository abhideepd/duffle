package com.duffle.dto;

import java.util.List;
import java.util.Map;

public class PagedPostsResponse {

    private List<PostResponse> items;
    private int page;
    private int size;
    private long totalElements;
    private long totalUserPosts;
    private boolean hasMore;
    private Map<String, Long> domainCounts;

    public PagedPostsResponse() {}

    public PagedPostsResponse(
            List<PostResponse> items,
            int page,
            int size,
            long totalElements,
            long totalUserPosts,
            boolean hasMore,
            Map<String, Long> domainCounts) {
        this.items = items;
        this.page = page;
        this.size = size;
        this.totalElements = totalElements;
        this.totalUserPosts = totalUserPosts;
        this.hasMore = hasMore;
        this.domainCounts = domainCounts;
    }

    public List<PostResponse> getItems() {
        return items;
    }

    public void setItems(List<PostResponse> items) {
        this.items = items;
    }

    public int getPage() {
        return page;
    }

    public void setPage(int page) {
        this.page = page;
    }

    public int getSize() {
        return size;
    }

    public void setSize(int size) {
        this.size = size;
    }

    public long getTotalElements() {
        return totalElements;
    }

    public void setTotalElements(long totalElements) {
        this.totalElements = totalElements;
    }

    public long getTotalUserPosts() {
        return totalUserPosts;
    }

    public void setTotalUserPosts(long totalUserPosts) {
        this.totalUserPosts = totalUserPosts;
    }

    public boolean isHasMore() {
        return hasMore;
    }

    public void setHasMore(boolean hasMore) {
        this.hasMore = hasMore;
    }

    public Map<String, Long> getDomainCounts() {
        return domainCounts;
    }

    public void setDomainCounts(Map<String, Long> domainCounts) {
        this.domainCounts = domainCounts;
    }
}

