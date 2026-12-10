package com.duffle.controller;

import com.duffle.model.User;
import com.duffle.repository.UserRepository;
import com.duffle.model.Tag;
import com.duffle.service.TagService;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {

    private static final Logger log = LoggerFactory.getLogger(SettingsController.class);

    private final UserRepository userRepository;
    private final TagService tagService;

    public SettingsController(UserRepository userRepository, TagService tagService) {
        this.userRepository = userRepository;
        this.tagService = tagService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getSettings(HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        String defaultTag = userRepository.findById(userId)
                .map(User::getDefaultTag)
                .orElse(Tag.DEFAULT_TAG_NAME);
        return ResponseEntity.ok(Map.of("defaultTag", defaultTag));
    }

    @PutMapping
    public ResponseEntity<?> updateSettings(
            @RequestBody(required = false) Map<String, String> body,
            HttpServletRequest httpServletRequest) {
        Long userId = (Long) httpServletRequest.getAttribute("currentUserId");
        String rawDefaultTag = body != null ? body.get("defaultTag") : null;
        String normalized = Tag.normalizeName(rawDefaultTag);

        if (!Tag.DEFAULT_TAG_NAME.equals(normalized) && !Tag.PRIVATE_TAG_NAME.equals(normalized)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "defaultTag must be either 'general' or 'private'"
            ));
        }

        tagService.ensureDefaultTag(userId);
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "User account not found"));
        }

        user.setDefaultTag(normalized);
        userRepository.save(user);
        log.info("Updated defaultTag to '{}' for userId={}", normalized, userId);
        return ResponseEntity.ok(Map.of("defaultTag", user.getDefaultTag()));
    }
}

