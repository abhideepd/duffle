package com.duffle.post;

import com.duffle.auth.User;
import com.duffle.auth.UserRepository;
import com.duffle.extractor.MetadataExtractorService;
import com.duffle.post.dto.CreatePostRequest;
import com.duffle.post.dto.ParsePreviewResponse;
import com.duffle.post.dto.PostResponse;
import com.duffle.post.dto.UserProfileResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class PostService {

    private static final Logger log = LoggerFactory.getLogger(PostService.class);

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final MetadataExtractorService metadataExtractorService;

    private static final Pattern URL_PATTERN = Pattern.compile("https?://\\S+");

    public PostService(PostRepository postRepository,
                       UserRepository userRepository,
                       MetadataExtractorService metadataExtractorService) {
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.metadataExtractorService = metadataExtractorService;
    }

    @Transactional
    public PostResponse savePost(Long userId, CreatePostRequest request) {
        String raw = request.getUrl() != null ? request.getUrl().trim() : "";
        String url = extractCleanUrl(raw);

        // Check if post is already saved by user
        Optional<Post> existing = postRepository.findByUserIdAndUrl(userId, url);
        if (existing.isPresent()) {
            log.info("Post already exists for userId={} and URL={}. Throwing duplicate exception with existingId={}",
                    userId, url, existing.get().getId());
            throw new DuplicatePostException("You have already saved this link!", existing.get().getId());
        }

        // log.debug("Extracting metadata for new post URL: {}", url);
        log.info("Extracting metadata for new post URL: {}", url);
        ParsePreviewResponse meta = metadataExtractorService.extract(raw.isEmpty() ? url : raw);

        // Check if resolved canonical URL is already saved by user
        if (meta.getUrl() != null && !meta.getUrl().isBlank() && !meta.getUrl().equals(url)) {
            Optional<Post> existingCanonical = postRepository.findByUserIdAndUrl(userId, meta.getUrl());
            if (existingCanonical.isPresent()) {
                log.info("Post already exists by canonical URL for userId={} and URL={}. Throwing duplicate exception with existingId={}",
                        userId, meta.getUrl(), existingCanonical.get().getId());
                throw new DuplicatePostException("You have already saved this link!", existingCanonical.get().getId());
            }
        }

        // Resolve current user's username
        User user = userRepository.findById(userId).orElse(null);
        String username = user != null ? user.getUsername() : "user" + userId;

        Post post = new Post(
                userId,
                username,
                meta.getUrl(),
                meta.getPlatform(),
                meta.getTitle(),
                meta.getAuthor(),
                meta.getDescription(),
                meta.getThumbnailUrl(),
                meta.getContentHtml()
        );

        Post saved = postRepository.save(post);
        log.info("Successfully created post id={} platform={} title='{}' by @{} for userId={}",
                saved.getId(), saved.getPlatform(), saved.getTitle(), username, userId);

        List<PostResponse> enriched = enrichPosts(List.of(saved), userId);
        return enriched.isEmpty() ? new PostResponse(saved) : enriched.get(0);
    }

    public List<PostResponse> getUserPosts(Long userId) {
        log.info("Fetching saved posts for userId={}", userId);
        List<Post> posts = postRepository.findByUserIdOrderByCreatedAtDesc(userId);
        List<PostResponse> enriched = enrichPosts(posts, userId);
        log.info("Enriched and returning {} post(s) for userId={}", enriched.size(), userId);
        return enriched;
    }

    public List<PostResponse> getCommunityFeed(Long currentUserId, int page, int size) {
        int pageSize = Math.max(1, Math.min(size, 50));
        int pageIndex = Math.max(0, page);
        PageRequest pageRequest = PageRequest.of(pageIndex, pageSize, Sort.by(Sort.Direction.DESC, "createdAt"));

        Page<Post> postPage;
        if (currentUserId != null) {
            postPage = postRepository.findCommunityFeedExcludingUser(currentUserId, pageRequest);
        } else {
            postPage = postRepository.findAllByOrderByCreatedAtDesc(pageRequest);
        }

        // Deduplicate by URL so multiple saves of the same link across the community show once with aggregated count
        List<Post> distinctPosts = new ArrayList<>();
        Set<String> seenUrls = new HashSet<>();
        for (Post p : postPage.getContent()) {
            if (p.getUrl() != null && seenUrls.add(p.getUrl())) {
                distinctPosts.add(p);
            }
        }

        return enrichPosts(distinctPosts, currentUserId);
    }

    public UserProfileResponse getUserPublicProfile(String username, Long currentUserId) {
        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException("Username cannot be empty");
        }
        String cleanUsername = username.trim().replace("@", "");

        User user = userRepository.findByUsername(cleanUsername)
                .orElseGet(() -> {
                    // Fallback to match email, email prefix, or "user{id}"
                    return userRepository.findAll().stream()
                            .filter(u -> cleanUsername.equalsIgnoreCase(u.getUsername()) ||
                                         cleanUsername.equalsIgnoreCase(u.getEmail()) ||
                                         cleanUsername.equalsIgnoreCase("user" + u.getId()) ||
                                         (u.getEmail() != null && u.getEmail().toLowerCase().startsWith(cleanUsername.toLowerCase() + "@")))
                            .findFirst()
                            .orElse(null);
                });

        if (user == null) {
            throw new NoSuchElementException("User @" + cleanUsername + " not found");
        }

        List<Post> posts = postRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        List<PostResponse> enrichedPosts = enrichPosts(posts, currentUserId);
        long totalSaved = postRepository.countByUserId(user.getId());
        log.info("Public profile resolved for user @{} (userId={}): {} posts returned, totalSaved={}", 
                user.getUsername(), user.getId(), enrichedPosts.size(), totalSaved);

        return new UserProfileResponse(user.getUsername(), totalSaved, user.getCreatedAt(), enrichedPosts);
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

    public ParsePreviewResponse previewUrl(String rawUrl, Long currentUserId) {
        String raw = rawUrl != null ? rawUrl.trim() : "";
        String url = extractCleanUrl(raw);
        // log.debug("Generating URL preview for: {}", url);
        log.info("Generating URL preview for: {}", url);
        ParsePreviewResponse meta = metadataExtractorService.extract(raw.isEmpty() ? url : raw);

        // Check who all has saved this link
        String targetUrl = (meta.getUrl() != null && !meta.getUrl().isBlank()) ? meta.getUrl() : url;
        List<Post> matches = postRepository.findByUrl(targetUrl);
        if (matches.isEmpty() && !targetUrl.equals(url)) {
            matches = postRepository.findByUrl(url);
        }

        List<String> savedByUsers = matches.stream()
                .map(p -> (p.getSavedByUsername() != null && !p.getSavedByUsername().isBlank())
                        ? p.getSavedByUsername() : "user" + p.getUserId())
                .distinct()
                .collect(Collectors.toList());

        boolean alreadySavedByYou = currentUserId != null && matches.stream().anyMatch(p -> p.getUserId().equals(currentUserId));

        meta.setSavedByUsers(savedByUsers);
        meta.setSavedCount(savedByUsers.size());
        meta.setAlreadySavedByYou(alreadySavedByYou);

        return meta;
    }

    private List<PostResponse> enrichPosts(List<Post> posts, Long currentUserId) {
        if (posts == null || posts.isEmpty()) {
            return Collections.emptyList();
        }

        List<String> urls = posts.stream()
                .map(Post::getUrl)
                .filter(u -> u != null && !u.isBlank())
                .distinct()
                .collect(Collectors.toList());

        List<Post> allMatches = postRepository.findByUrlIn(urls);

        Map<String, List<String>> usernamesByUrl = new HashMap<>();
        Map<String, Set<Long>> userIdsByUrl = new HashMap<>();

        Map<Long, String> usernameByUserId = new HashMap<>();

        for (Post p : allMatches) {
            String u = p.getUrl();
            if (u == null) continue;
            String uname = p.getSavedByUsername();
            if (uname == null || uname.isBlank()) {
                uname = usernameByUserId.computeIfAbsent(p.getUserId(), uid ->
                    userRepository.findById(uid).map(User::getUsername).orElse("user" + uid)
                );
            }

            usernamesByUrl.computeIfAbsent(u, k -> new ArrayList<>()).add(uname);
            userIdsByUrl.computeIfAbsent(u, k -> new HashSet<>()).add(p.getUserId());
        }

        return posts.stream().map(post -> {
            PostResponse resp = new PostResponse(post);
            if (resp.getSavedByUsername() == null || resp.getSavedByUsername().isBlank()) {
                resp.setSavedByUsername(usernameByUserId.computeIfAbsent(post.getUserId(), uid ->
                    userRepository.findById(uid).map(User::getUsername).orElse("user" + uid)
                ));
            }
            List<String> rawUsers = usernamesByUrl.getOrDefault(post.getUrl(), Collections.emptyList());
            List<String> distinctUsers = rawUsers.stream().distinct().collect(Collectors.toList());
            resp.setSavedByUsers(distinctUsers);
            resp.setSavedCount(distinctUsers.size());

            Set<Long> userIds = userIdsByUrl.getOrDefault(post.getUrl(), Collections.emptySet());
            resp.setSavedByCurrentUser(currentUserId != null && userIds.contains(currentUserId));
            resp.setTrending(distinctUsers.size() > 1);

            return resp;
        }).collect(Collectors.toList());
    }

    public List<Map<String, Object>> getSaversForUrl(String rawUrl, Long currentUserId) {
        if (rawUrl == null || rawUrl.isBlank()) return Collections.emptyList();
        String clean = extractCleanUrl(rawUrl);
        String url = clean.isEmpty() ? rawUrl.trim() : clean;

        List<Post> matches = postRepository.findByUrl(url);
        if (matches.isEmpty() && !url.equals(rawUrl.trim())) {
            matches = postRepository.findByUrl(rawUrl.trim());
        }

        List<Map<String, Object>> list = new ArrayList<>();
        Set<Long> seenUserIds = new HashSet<>();

        for (Post p : matches) {
            if (!seenUserIds.add(p.getUserId())) continue;
            User u = userRepository.findById(p.getUserId()).orElse(null);
            String username = p.getSavedByUsername();
            if ((username == null || username.isBlank()) && u != null) {
                username = u.getUsername();
            }
            if (username == null || username.isBlank()) {
                username = "user" + p.getUserId();
            }

            Map<String, Object> map = new LinkedHashMap<>();
            map.put("userId", p.getUserId());
            map.put("username", username);
            map.put("savedAt", p.getCreatedAt());
            map.put("isCurrentUser", currentUserId != null && p.getUserId().equals(currentUserId));
            if (u != null) {
                map.put("memberSince", u.getCreatedAt());
                map.put("totalSaved", postRepository.countByUserId(u.getId()));
            } else {
                map.put("memberSince", p.getCreatedAt());
                map.put("totalSaved", 1);
            }
            list.add(map);
        }
        return list;
    }

    private String extractCleanUrl(String input) {
        if (input == null || input.isBlank()) return "";
        Matcher m = URL_PATTERN.matcher(input);
        if (m.find()) {
            return m.group(0).replaceAll("[\\)\\]\\.,]+$", "").trim();
        }
        return input.trim();
    }
}
