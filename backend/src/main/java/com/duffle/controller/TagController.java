package com.duffle.controller;

import com.duffle.exception.DuplicateTagException;
import com.duffle.service.TagService;
import com.duffle.dto.CreateTagRequest;
import com.duffle.dto.TagResponse;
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
@RequestMapping("/api/tags")
public class TagController {

    private static final Logger log = LoggerFactory.getLogger(TagController.class);

    private final TagService tagService;

    public TagController(TagService tagService) {
        this.tagService = tagService;
    }

    @GetMapping
    public ResponseEntity<List<TagResponse>> getUserTags(HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Fetching tags for userId={}", userId);
        return ResponseEntity.ok(tagService.getUserTags(userId));
    }

    @PostMapping
    public ResponseEntity<?> createTag(
            @Valid @RequestBody CreateTagRequest request,
            HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Creating tag '{}' for userId={}", request.getName(), userId);

        try {
            TagResponse created = tagService.createTag(userId, request.getName());
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (DuplicateTagException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                    "error", e.getMessage(),
                    "tag", e.getExistingTag()
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteTag(
            @PathVariable Long id,
            HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        log.info("Deleting tagId={} for userId={}", id, userId);

        try {
            tagService.deleteTag(userId, id);
            return ResponseEntity.ok(Map.of("message", "Tag deleted successfully"));
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}

