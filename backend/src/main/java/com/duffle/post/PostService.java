package com.duffle.post;

import com.duffle.extractor.MetadataExtractorService;
import com.duffle.post.dto.CreatePostRequest;
import com.duffle.post.dto.ParsePreviewResponse;
import com.duffle.post.dto.PostResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class PostService {

    private static final Logger log = LoggerFactory.getLogger(PostService.class);

    private final PostRepository postRepository;
    private final MetadataExtractorService metadataExtractorService;

    public PostService(PostRepository postRepository, MetadataExtractorService metadataExtractorService) {
        this.postRepository = postRepository;
        this.metadataExtractorService = metadataExtractorService;
    }

    private static final java.util.regex.Pattern URL_PATTERN = java.util.regex.Pattern.compile("https?://\\S+");

    @Transactional
    public PostResponse savePost(Long userId, CreatePostRequest request) {
        String raw = request.getUrl() != null ? request.getUrl().trim() : "";
        String url = extractCleanUrl(raw);

        // Check if post is already saved by user
        Optional<Post> existing = postRepository.findByUserIdAndUrl(userId, url);
        if (existing.isPresent()) {
            log.info("Post already exists for userId={} and URL={}. Returning existing post id={}", userId, url, existing.get().getId());
            return new PostResponse(existing.get());
        }

        log.debug("Extracting metadata for new post URL: {}", url);
        ParsePreviewResponse meta = metadataExtractorService.extract(raw.isEmpty() ? url : raw);

        // Check if resolved canonical URL is already saved by user
        if (meta.getUrl() != null && !meta.getUrl().isBlank() && !meta.getUrl().equals(url)) {
            Optional<Post> existingCanonical = postRepository.findByUserIdAndUrl(userId, meta.getUrl());
            if (existingCanonical.isPresent()) {
                log.info("Post already exists by canonical URL for userId={} and URL={}. Returning existing post id={}", userId, meta.getUrl(), existingCanonical.get().getId());
                return new PostResponse(existingCanonical.get());
            }
        }

        Post post = new Post(
                userId,
                meta.getUrl(),
                meta.getPlatform(),
                meta.getTitle(),
                meta.getAuthor(),
                meta.getDescription(),
                meta.getThumbnailUrl(),
                meta.getContentHtml()
        );

        Post saved = postRepository.save(post);
        log.info("Successfully created post id={} platform={} title='{}' for userId={}", saved.getId(), saved.getPlatform(), saved.getTitle(), userId);
        return new PostResponse(saved);
    }

    public List<PostResponse> getUserPosts(Long userId) {
        return postRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(PostResponse::new)
                .collect(Collectors.toList());
    }

    @Transactional
    public boolean deletePost(Long userId, Long postId) {
        Optional<Post> post = postRepository.findById(postId);
        if (post.isPresent() && post.get().getUserId().equals(userId)) {
            postRepository.delete(post.get());
            log.info("Deleted post id={} owned by userId={}", postId, userId);
            return true;
        }
        log.warn("Cannot delete post id={}: Record not found or does not belong to userId={}", postId, userId);
        return false;
    }

    public ParsePreviewResponse previewUrl(String rawUrl) {
        String raw = rawUrl != null ? rawUrl.trim() : "";
        String url = extractCleanUrl(raw);
        log.debug("Generating URL preview for: {}", url);
        return metadataExtractorService.extract(raw.isEmpty() ? url : raw);
    }

    private String extractCleanUrl(String input) {
        if (input == null || input.isBlank()) return "";
        java.util.regex.Matcher m = URL_PATTERN.matcher(input);
        if (m.find()) {
            return m.group(0).replaceAll("[\\)\\]\\.,]+$", "").trim();
        }
        return input.trim();
    }
}

