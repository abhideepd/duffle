package com.duffle.post;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PostRepository extends JpaRepository<Post, Long> {
    List<Post> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<Post> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);
    Optional<Post> findByUserIdAndUrl(Long userId, String url);
    List<Post> findByUrl(String url);
    List<Post> findByUrlIn(List<String> urls);
    Page<Post> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @org.springframework.data.jpa.repository.Query(
        "SELECT p FROM Post p WHERE p.userId != :userId AND p.url NOT IN (SELECT my.url FROM Post my WHERE my.userId = :userId) ORDER BY p.createdAt DESC"
    )
    Page<Post> findCommunityFeedExcludingUser(
        @org.springframework.data.repository.query.Param("userId") Long userId,
        Pageable pageable
    );

    long countByUserId(Long userId);
    long countByUrl(String url);
}
