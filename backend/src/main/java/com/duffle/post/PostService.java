package com.duffle.post;

import com.duffle.post.dto.CreatePostRequest;
import com.duffle.post.dto.ParsePreviewResponse;
import com.duffle.post.dto.PostResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class PostService {

    private final PostRepository postRepository;
    private final MetadataExtractorService metadataExtractorService;

    public PostService(PostRepository postRepository, MetadataExtractorService metadataExtractorService) {
        this.postRepository = postRepository;
        this.metadataExtractorService = metadataExtractorService;
    }

    @Transactional
    public PostResponse savePost(Long userId, CreatePostRequest request) {
        String url = request.getUrl().trim();

        // Check if post is already saved by user
        Optional<Post> existing = postRepository.findByUserIdAndUrl(userId, url);
        if (existing.isPresent()) {
            return new PostResponse(existing.get());
        }

        ParsePreviewResponse meta = metadataExtractorService.extract(url);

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
            return true;
        }
        return false;
    }

    public ParsePreviewResponse previewUrl(String url) {
        return metadataExtractorService.extract(url);
    }
}
