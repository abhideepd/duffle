package com.duffle.post;

import com.duffle.post.dto.CreatePostRequest;
import com.duffle.post.dto.ParsePreviewResponse;
import com.duffle.post.dto.PostResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/posts")
public class PostController {

    private static final Logger log = LoggerFactory.getLogger(PostController.class);

    private final PostService postService;

    public PostController(PostService postService) {
        this.postService = postService;
    }

    @PostMapping
    public ResponseEntity<PostResponse> createPost(
            @Valid @RequestBody CreatePostRequest request,
            HttpServletRequest httpServletRequest) {

        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Received request to save post for userId={}: URL={}", userId, request.getUrl());

        PostResponse response = postService.savePost(userId, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<List<PostResponse>> getPosts(HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.debug("Received request to fetch posts for userId={}", userId);

        List<PostResponse> posts = postService.getUserPosts(userId);
        log.info("Fetched {} posts for userId={}", posts.size(), userId);
        return ResponseEntity.ok(posts);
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
    public ResponseEntity<ParsePreviewResponse> parsePreview(@RequestBody Map<String, String> body) {
        String url = body.get("url");
        if (url == null || url.isBlank()) {
            log.warn("Invalid preview parse request: Empty or missing URL");
            return ResponseEntity.badRequest().build();
        }

        log.info("Received request to parse URL preview: {}", url);
        ParsePreviewResponse response = postService.previewUrl(url);
        return ResponseEntity.ok(response);
    }
}

