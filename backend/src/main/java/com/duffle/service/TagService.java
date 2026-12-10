package com.duffle.service;

import com.duffle.exception.DuplicateTagException;
import com.duffle.model.Tag;
import com.duffle.repository.TagRepository;
import com.duffle.model.User;
import com.duffle.repository.UserRepository;
import com.duffle.model.Post;
import com.duffle.repository.PostRepository;
import com.duffle.dto.TagResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class TagService {

    private static final Logger log = LoggerFactory.getLogger(TagService.class);

    private final TagRepository tagRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;

    public TagService(TagRepository tagRepository,
                      PostRepository postRepository,
                      UserRepository userRepository) {
        this.tagRepository = tagRepository;
        this.postRepository = postRepository;
        this.userRepository = userRepository;
    }

    public String getUserDefaultTagName(Long userId) {
        return userRepository.findById(userId)
                .map(User::getDefaultTag)
                .orElse(Tag.DEFAULT_TAG_NAME);
    }

    @Transactional
    public Tag getEffectiveDefaultTag(Long userId) {
        Tag generalTag = ensureDefaultTag(userId);
        String preferred = getUserDefaultTagName(userId);
        if (Tag.PRIVATE_TAG_NAME.equals(preferred)) {
            return ensureBuiltInTag(userId, Tag.PRIVATE_TAG_NAME);
        }
        return generalTag;
    }

    @Transactional
    public Tag ensureDefaultTag(Long userId) {
        Tag defaultTag = ensureBuiltInTag(userId, Tag.DEFAULT_TAG_NAME);
        ensureBuiltInTag(userId, Tag.PRIVATE_TAG_NAME);
        return defaultTag;
    }

    private Tag ensureBuiltInTag(Long userId, String tagName) {
        return tagRepository.findByUserIdAndName(userId, tagName)
                .orElseGet(() -> {
                    try {
                        log.info("Creating built-in '{}' tag for userId={}", tagName, userId);
                        return tagRepository.save(new Tag(userId, tagName));
                    } catch (DataIntegrityViolationException e) {
                        return tagRepository.findByUserIdAndName(userId, tagName)
                                .orElseThrow(() -> e);
                    }
                });
    }

    @Transactional
    public List<TagResponse> getUserTags(Long userId) {
        ensureDefaultTag(userId);
        String defaultTagName = getUserDefaultTagName(userId);
        List<Tag> tags = tagRepository.findByUserIdOrderByNameAsc(userId);

        Map<Long, Long> countsByTagId = new HashMap<>();
        for (Object[] row : postRepository.countPostsByTagForUser(userId)) {
            if (row != null && row.length >= 2 && row[0] instanceof Number idNum && row[1] instanceof Number cntNum) {
                countsByTagId.put(idNum.longValue(), cntNum.longValue());
            }
        }
        long untaggedCount = postRepository.countUntaggedPostsByUserId(userId);

        List<TagResponse> result = new ArrayList<>();
        for (Tag tag : tags) {
            long count = countsByTagId.getOrDefault(tag.getId(), 0L);
            if (tag.isDefault()) {
                count += untaggedCount;
            }
            boolean isDefaultForUser = defaultTagName.equals(tag.getName());
            result.add(new TagResponse(tag, count, isDefaultForUser));
        }

        result.sort((a, b) -> {
            int rankA = Tag.DEFAULT_TAG_NAME.equals(a.getName()) ? 0 : (Tag.PRIVATE_TAG_NAME.equals(a.getName()) ? 1 : 2);
            int rankB = Tag.DEFAULT_TAG_NAME.equals(b.getName()) ? 0 : (Tag.PRIVATE_TAG_NAME.equals(b.getName()) ? 1 : 2);
            if (rankA != rankB) {
                return Integer.compare(rankA, rankB);
            }
            return a.getName().compareToIgnoreCase(b.getName());
        });
        return result;
    }

    @Transactional
    public TagResponse createTag(Long userId, String rawName) {
        String normalized = validateAndNormalizeName(rawName);
        ensureDefaultTag(userId);
        String defaultTagName = getUserDefaultTagName(userId);

        Optional<Tag> existing = tagRepository.findByUserIdAndName(userId, normalized);
        if (existing.isPresent()) {
            long count = countPostsForTag(userId, existing.get());
            boolean isDefaultForUser = defaultTagName.equals(existing.get().getName());
            throw new DuplicateTagException(
                    "Tag #" + normalized + " already exists",
                    new TagResponse(existing.get(), count, isDefaultForUser)
            );
        }

        Tag saved = tagRepository.save(new Tag(userId, normalized));
        log.info("Created tag '{}' (id={}) for userId={}", saved.getName(), saved.getId(), userId);
        return new TagResponse(saved, 0L, false);
    }

    @Transactional
    public Set<Tag> resolveTagsForPost(Long userId, List<String> requestedNames) {
        Tag effectiveDefaultTag = getEffectiveDefaultTag(userId);
        if (requestedNames == null || requestedNames.isEmpty()) {
            return new LinkedHashSet<>(List.of(effectiveDefaultTag));
        }

        List<String> normalizedNames = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (String raw : requestedNames) {
            if (raw == null) {
                continue;
            }
            String normalized = Tag.normalizeName(raw);
            if (!normalized.isEmpty()) {
                if (Tag.containsWhitespace(normalized)) {
                    throw new IllegalArgumentException("Tags cannot contain spaces");
                }
                if (normalized.length() > Tag.MAX_NAME_LENGTH) {
                    throw new IllegalArgumentException(
                            "Tag name '" + normalized + "' must be " + Tag.MAX_NAME_LENGTH + " characters or fewer"
                    );
                }
                if (seen.add(normalized)) {
                    normalizedNames.add(normalized);
                }
            }
        }

        if (normalizedNames.isEmpty()) {
            return new LinkedHashSet<>(List.of(effectiveDefaultTag));
        }

        Map<String, Tag> existingMap = new HashMap<>();
        for (Tag tag : tagRepository.findByUserIdAndNameIn(userId, normalizedNames)) {
            existingMap.put(tag.getName(), tag);
        }

        Set<Tag> resolved = new LinkedHashSet<>();
        for (String name : normalizedNames) {
            Tag tag = existingMap.get(name);
            if (tag == null) {
                tag = tagRepository.save(new Tag(userId, name));
                existingMap.put(name, tag);
                log.info("Auto-created tag '{}' (id={}) for userId={}", name, tag.getId(), userId);
            }
            resolved.add(tag);
        }

        return resolved;
    }

    @Transactional
    public void deleteTag(Long userId, Long tagId) {
        Tag tag = tagRepository.findByIdAndUserId(tagId, userId)
                .orElseThrow(() -> new NoSuchElementException("Tag not found"));

        if (tag.isDefault()) {
            throw new IllegalArgumentException("Cannot delete the default 'general' tag");
        }
        if (tag.isPrivateTag()) {
            throw new IllegalArgumentException("Cannot delete the built-in 'private' tag");
        }

        Tag fallbackTag = getEffectiveDefaultTag(userId);
        List<Post> affectedPosts = postRepository.findByUserIdAndTags_Id(userId, tagId);
        for (Post post : affectedPosts) {
            post.getTags().remove(tag);
            if (post.getTags().isEmpty()) {
                post.getTags().add(fallbackTag);
            }
            postRepository.save(post);
        }

        tagRepository.delete(tag);
        log.info("Deleted tag '{}' (id={}) for userId={}, updated {} affected post(s)",
                tag.getName(), tagId, userId, affectedPosts.size());
    }

    private long countPostsForTag(Long userId, Tag tag) {
        long count = 0L;
        for (Object[] row : postRepository.countPostsByTagForUser(userId)) {
            if (row != null && row.length >= 2 && row[0] instanceof Number idNum && row[1] instanceof Number cntNum) {
                if (idNum.longValue() == tag.getId()) {
                    count = cntNum.longValue();
                    break;
                }
            }
        }
        if (tag.isDefault()) {
            count += postRepository.countUntaggedPostsByUserId(userId);
        }
        return count;
    }

    private String validateAndNormalizeName(String rawName) {
        if (rawName != null && Tag.containsWhitespace(rawName.trim())) {
            throw new IllegalArgumentException("Tags cannot contain spaces");
        }
        String normalized = Tag.normalizeName(rawName);
        if (normalized.isEmpty()) {
            throw new IllegalArgumentException("Tag name cannot be empty");
        }
        if (Tag.containsWhitespace(normalized)) {
            throw new IllegalArgumentException("Tags cannot contain spaces");
        }
        if (normalized.length() > Tag.MAX_NAME_LENGTH) {
            throw new IllegalArgumentException("Tag name must be " + Tag.MAX_NAME_LENGTH + " characters or fewer");
        }
        return normalized;
    }
}

