package com.duffle.controller;

import com.duffle.exception.DuplicatePostException;
import com.duffle.service.PostService;
import com.duffle.dto.CreatePostRequest;
import com.duffle.dto.PagedPostsResponse;
import com.duffle.dto.ParsePreviewResponse;
import com.duffle.dto.PostResponse;
import com.duffle.dto.UpdatePostTagsRequest;
import com.duffle.dto.UserProfileResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/posts")
public class PostController {

    private static final Logger log = LoggerFactory.getLogger(PostController.class);

    private final PostService postService;

    public PostController(PostService postService) {
        this.postService = postService;
    }

    @PostMapping
    public ResponseEntity<?> createPost(
            @Valid @RequestBody CreatePostRequest request,
            HttpServletRequest httpServletRequest) {

        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Received request to save post for userId={}: URL={}", userId, request.getUrl());

        try {
            PostResponse response = postService.savePost(userId, request);
            return ResponseEntity.ok(response);
        } catch (DuplicatePostException e) {
            log.warn("Duplicate link blocked for userId={}: existingPostId={}", userId, e.getExistingPostId());
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                    "error", e.getMessage(),
                    "existingPostId", e.getExistingPostId()
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<List<PostResponse>> getPosts(
            @RequestParam(required = false) String tag,
            HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Received request to fetch posts for userId={} tag={}", userId, tag);

        List<PostResponse> posts = postService.getUserPosts(userId, tag);
        log.info("Fetched {} posts for userId={}", posts.size(), userId);
        return ResponseEntity.ok(posts);
    }

    @GetMapping("/paged")
    public ResponseEntity<PagedPostsResponse> getPostsPaged(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(required = false) String platform,
            @RequestParam(required = false) String tag,
            @RequestParam(required = false) String q,
            HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Received request for paged posts userId={} page={} size={} platform={} tag={} q={}",
                userId, page, size, platform, tag, q);

        return ResponseEntity.ok(postService.getUserPostsPaged(userId, page, size, platform, tag, q));
    }

    @PutMapping("/{id}/tags")
    public ResponseEntity<?> updatePostTags(
            @PathVariable Long id,
            @RequestBody(required = false) UpdatePostTagsRequest request,
            HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        List<String> tags = request != null ? request.getTags() : null;
        log.info("Updating tags on postId={} for userId={}: {}", id, userId, tags);

        try {
            PostResponse updated = postService.updatePostTags(userId, id, tags);
            return ResponseEntity.ok(updated);
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/feed")
    public ResponseEntity<List<PostResponse>> getCommunityFeed(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size,
            HttpServletRequest httpServletRequest) {

        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        // log.debug("Fetching community feed page={} size={} for userId={}", page, size, userId);
        log.info("Fetching community feed page={} size={} for userId={}", page, size, userId);

        List<PostResponse> feed = postService.getCommunityFeed(userId, page, size);
        log.info("Returned {} feed posts for userId={} (page={}, size={})", feed.size(), userId, page, size);
        return ResponseEntity.ok(feed);
    }

    @GetMapping("/user/{username}")
    public ResponseEntity<?> getUserProfile(
            @PathVariable String username,
            HttpServletRequest httpServletRequest) {

        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Fetching public profile for username='{}' requested by userId={}", username, userId);

        try {
            UserProfileResponse profile = postService.getUserPublicProfile(username, userId);
            log.info("Successfully fetched public profile for username='{}' ({} posts)", username, profile.getPosts() != null ? profile.getPosts().size() : 0);
            return ResponseEntity.ok(profile);
        } catch (NoSuchElementException e) {
            log.warn("Public profile not found for username='{}': {}", username, e.getMessage());
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            log.warn("Invalid profile request for username='{}': {}", username, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deletePost(
            @PathVariable Long id,
            HttpServletRequest httpServletRequest) {

        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Received request to delete postId={} for userId={}", id, userId);

        boolean deleted = postService.deletePost(userId, id);
        if (deleted) {
            log.info("Successfully deleted postId={} for userId={}", id, userId);
            return ResponseEntity.ok(Map.of("message", "Post deleted successfully"));
        } else {
            log.warn("Failed to delete postId={}: Not found or unauthorized for userId={}", id, userId);
            return ResponseEntity.notFound().build();
        }
    }

    @PostMapping("/parse")
    public ResponseEntity<ParsePreviewResponse> parsePreview(
            @RequestBody Map<String, String> body,
            HttpServletRequest httpServletRequest) {

        String url = body.get("url");
        if (url == null || url.isBlank()) {
            log.warn("Invalid preview parse request: Empty or missing URL");
            return ResponseEntity.badRequest().build();
        }

        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Received request to parse URL preview: {} (userId={})", url, userId);

        ParsePreviewResponse response = postService.previewUrl(url, userId);
        log.info("URL preview parsed successfully: platform={}, title='{}'", response.getPlatform(), response.getTitle());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/savers")
    public ResponseEntity<List<Map<String, Object>>> getPostSavers(
            @RequestParam String url,
            HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Fetching savers for URL='{}' requested by userId={}", url, userId);
        List<Map<String, Object>> savers = postService.getSaversForUrl(url, userId);
        log.info("Found and returned {} saver(s) for URL='{}'", savers.size(), url);
        return ResponseEntity.ok(savers);
    }
}
