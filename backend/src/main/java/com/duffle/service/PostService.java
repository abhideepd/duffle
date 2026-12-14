package com.duffle.service;

import com.duffle.model.Platform;
import com.duffle.model.Post;
import com.duffle.repository.PostRepository;
import com.duffle.model.User;
import com.duffle.repository.UserRepository;
import com.duffle.service.extractor.MetadataExtractorService;
import com.duffle.dto.CreatePostRequest;
import com.duffle.dto.PagedPostsResponse;
import com.duffle.dto.ParsePreviewResponse;
import com.duffle.dto.PostResponse;
import com.duffle.dto.UserProfileResponse;
import com.duffle.exception.DuplicatePostException;
import com.duffle.model.Tag;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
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
    private final TagService tagService;

    private static final Pattern URL_PATTERN = Pattern.compile("https?://\\S+");

    public PostService(PostRepository postRepository,
                       UserRepository userRepository,
                       MetadataExtractorService metadataExtractorService,
                       TagService tagService) {
        this.postRepository = postRepository;
        this.userRepository = userRepository;
        this.metadataExtractorService = metadataExtractorService;
        this.tagService = tagService;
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
        Set<Tag> resolvedTags = tagService.resolveTagsForPost(userId, request.getTags());
        post.setTags(resolvedTags);

        Post saved = postRepository.save(post);
        log.info("Successfully created post id={} platform={} title='{}' tags={} by @{} for userId={}",
                saved.getId(), saved.getPlatform(), saved.getTitle(),
                resolvedTags.stream().map(Tag::getName).toList(), username, userId);

        List<PostResponse> enriched = enrichPosts(List.of(saved), userId);
        return enriched.isEmpty() ? new PostResponse(saved) : enriched.get(0);
    }

    @Transactional(readOnly = true)
    public List<PostResponse> getUserPosts(Long userId) {
        return getUserPosts(userId, null);
    }

    @Transactional(readOnly = true)
    public List<PostResponse> getUserPosts(Long userId, String tagFilter) {
        log.info("Fetching saved posts for userId={} tagFilter={}", userId, tagFilter);
        List<Post> posts = postRepository.findByUserIdWithTagsOrderByCreatedAtDesc(userId);
        List<PostResponse> enriched = enrichPosts(posts, userId);
        String normalizedFilter = Tag.normalizeName(tagFilter);
        if (!normalizedFilter.isEmpty()) {
            enriched = enriched.stream()
                    .filter(p -> p.getTags() != null && p.getTags().stream()
                            .anyMatch(t -> t.equalsIgnoreCase(normalizedFilter)))
                    .collect(Collectors.toList());
        }
        log.info("Enriched and returning {} post(s) for userId={}", enriched.size(), userId);
        return enriched;
    }

    @Transactional(readOnly = true)
    public PagedPostsResponse getUserPostsPaged(
            Long userId,
            int page,
            int size,
            String platformFilter,
            String tagFilter,
            String searchQuery) {
        int pageSize = Math.max(1, Math.min(size, 50));
        int pageIndex = Math.max(0, page);
        PageRequest pageRequest = PageRequest.of(pageIndex, pageSize, Sort.by(Sort.Direction.DESC, "createdAt"));

        Platform platform = parsePlatformFilter(platformFilter);
        String rawNormalizedTag = Tag.normalizeName(tagFilter);
        String normalizedTag = ("all".equals(rawNormalizedTag) || rawNormalizedTag.isEmpty()) ? null : rawNormalizedTag;
        boolean includeUntagged = Tag.DEFAULT_TAG_NAME.equals(normalizedTag);

        String trimmedSearch = searchQuery != null ? searchQuery.trim().toLowerCase() : "";
        String search = trimmedSearch.isEmpty() ? null : trimmedSearch;
        String cleanTagSearch = trimmedSearch.startsWith("#") ? trimmedSearch.substring(1).trim() : trimmedSearch;
        String tagSearch = cleanTagSearch.isEmpty() ? null : cleanTagSearch;

        Specification<Post> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("userId"), userId));

            if (platform != null) {
                predicates.add(cb.equal(root.get("platform"), platform));
            }

            if (normalizedTag != null) {
                Subquery<Long> tagSubquery = query.subquery(Long.class);
                Root<Post> subRoot = tagSubquery.from(Post.class);
                Join<Post, Tag> subTags = subRoot.join("tags");
                tagSubquery.select(subRoot.get("id")).where(
                        cb.equal(subRoot.get("id"), root.get("id")),
                        cb.equal(cb.lower(subTags.get("name")), normalizedTag)
                );
                Predicate hasTag = cb.exists(tagSubquery);
                if (includeUntagged) {
                    predicates.add(cb.or(hasTag, cb.isEmpty(root.get("tags"))));
                } else {
                    predicates.add(hasTag);
                }
            }

            if (search != null) {
                String pattern = "%" + search + "%";
                List<Predicate> searchOr = new ArrayList<>();
                searchOr.add(cb.like(cb.lower(root.get("title")), pattern));
                searchOr.add(cb.and(
                        cb.isNotNull(root.get("author")),
                        cb.like(cb.lower(root.get("author")), pattern)
                ));
                searchOr.add(cb.and(
                        cb.isNotNull(root.get("description")),
                        cb.like(cb.lower(root.get("description")), pattern)
                ));
                if (tagSearch != null) {
                    String tagPattern = "%" + tagSearch + "%";
                    Subquery<Long> tagSearchSub = query.subquery(Long.class);
                    Root<Post> subRoot = tagSearchSub.from(Post.class);
                    Join<Post, Tag> subTags = subRoot.join("tags");
                    tagSearchSub.select(subRoot.get("id")).where(
                            cb.equal(subRoot.get("id"), root.get("id")),
                            cb.like(cb.lower(subTags.get("name")), tagPattern)
                    );
                    searchOr.add(cb.exists(tagSearchSub));
                }
                predicates.add(cb.or(searchOr.toArray(new Predicate[0])));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Post> postPage = postRepository.findAll(spec, pageRequest);

        List<PostResponse> enriched = enrichPosts(postPage.getContent(), userId);
        Map<String, Long> domainCounts = buildDomainCounts(userId);
        long totalUserPosts = domainCounts.getOrDefault("ALL", 0L);

        log.info("Returning paged posts for userId={} page={} size={} count={} total={} hasMore={}",
                userId, pageIndex, pageSize, enriched.size(), postPage.getTotalElements(), postPage.hasNext());

        return new PagedPostsResponse(
                enriched,
                pageIndex,
                pageSize,
                postPage.getTotalElements(),
                totalUserPosts,
                postPage.hasNext(),
                domainCounts
        );
    }

    private Platform parsePlatformFilter(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String upper = raw.trim().toUpperCase();
        if ("ALL".equals(upper)) {
            return null;
        }
        try {
            return Platform.valueOf(upper);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private Map<String, Long> buildDomainCounts(Long userId) {
        Map<String, Long> counts = new LinkedHashMap<>();
        long total = 0L;
        for (Object[] row : postRepository.countPostsByPlatformForUser(userId)) {
            if (row != null && row.length >= 2 && row[0] instanceof Platform platform && row[1] instanceof Number cnt) {
                long count = cnt.longValue();
                counts.put(platform.name(), count);
                total += count;
            }
        }
        counts.put("ALL", total);
        return counts;
    }

    @Transactional
    public PostResponse updatePostTags(Long userId, Long postId, List<String> tagNames) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new NoSuchElementException("Post not found"));
        if (!post.getUserId().equals(userId)) {
            throw new SecurityException("You do not have permission to edit tags on this post");
        }
        Set<Tag> resolvedTags = tagService.resolveTagsForPost(userId, tagNames);
        post.setTags(resolvedTags);
        Post saved = postRepository.save(post);
        log.info("Updated tags on postId={} for userId={} to {}",
                postId, userId, resolvedTags.stream().map(Tag::getName).toList());
        List<PostResponse> enriched = enrichPosts(List.of(saved), userId);
        return enriched.isEmpty() ? new PostResponse(saved) : enriched.get(0);
    }

    @Transactional(readOnly = true)
    public List<PostResponse> getCommunityFeed(Long currentUserId, int page, int size) {
        int pageSize = Math.max(1, Math.min(size, 50));
        int pageIndex = Math.max(0, page);
        PageRequest pageRequest = PageRequest.of(pageIndex, pageSize, Sort.by(Sort.Direction.DESC, "createdAt"));

        Page<Post> postPage;
        if (currentUserId != null) {
            postPage = postRepository.findCommunityFeedExcludingUser(currentUserId, pageRequest);
        } else {
            postPage = postRepository.findPublicCommunityFeed(pageRequest);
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

    @Transactional(readOnly = true)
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

        boolean isOwner = currentUserId != null && user.getId().equals(currentUserId);
        List<Post> posts = postRepository.findByUserIdWithTagsOrderByCreatedAtDesc(user.getId());
        if (!isOwner) {
            posts = posts.stream()
                    .filter(p -> !isPrivatePost(p))
                    .collect(Collectors.toList());
        }
        List<PostResponse> enrichedPosts = enrichPosts(posts, currentUserId);
        long totalSaved = isOwner ? postRepository.countByUserId(user.getId()) : enrichedPosts.size();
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

    @Transactional(readOnly = true)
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
                .filter(p -> !isPrivatePost(p))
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
            userIdsByUrl.computeIfAbsent(u, k -> new HashSet<>()).add(p.getUserId());
            if (isPrivatePost(p)) {
                continue;
            }
            String uname = p.getSavedByUsername();
            if (uname == null || uname.isBlank()) {
                uname = usernameByUserId.computeIfAbsent(p.getUserId(), uid ->
                    userRepository.findById(uid).map(User::getUsername).orElse("user" + uid)
                );
            }

            usernamesByUrl.computeIfAbsent(u, k -> new ArrayList<>()).add(uname);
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

    @Transactional(readOnly = true)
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
            if (isPrivatePost(p)) continue;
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

    private boolean isPrivatePost(Post post) {
        return post.getTags() != null && post.getTags().stream()
                .anyMatch(t -> Tag.PRIVATE_TAG_NAME.equalsIgnoreCase(t.getName()));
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
