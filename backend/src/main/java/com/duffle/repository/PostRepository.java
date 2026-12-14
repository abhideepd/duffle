package com.duffle.repository;

import com.duffle.model.Platform;
import com.duffle.model.Post;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface PostRepository extends JpaRepository<Post, Long>, JpaSpecificationExecutor<Post> {
    List<Post> findByUserIdOrderByCreatedAtDesc(Long userId);

    @Query("SELECT DISTINCT p FROM Post p LEFT JOIN FETCH p.tags WHERE p.userId = :userId ORDER BY p.createdAt DESC")
    List<Post> findByUserIdWithTagsOrderByCreatedAtDesc(@Param("userId") Long userId);

    List<Post> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);
    Optional<Post> findByUserIdAndUrl(Long userId, String url);
    List<Post> findByUrl(String url);
    List<Post> findByUrlIn(List<String> urls);
    Page<Post> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query(
        "SELECT p FROM Post p WHERE p.userId != :userId " +
        "AND p.url NOT IN (SELECT my.url FROM Post my WHERE my.userId = :userId) " +
        "AND NOT EXISTS (SELECT t.id FROM Post p2 JOIN p2.tags t WHERE p2.id = p.id AND LOWER(t.name) = 'private') " +
        "ORDER BY p.createdAt DESC"
    )
    Page<Post> findCommunityFeedExcludingUser(
        @Param("userId") Long userId,
        Pageable pageable
    );

    @Query(
        "SELECT p FROM Post p WHERE NOT EXISTS (SELECT t.id FROM Post p2 JOIN p2.tags t WHERE p2.id = p.id AND LOWER(t.name) = 'private') " +
        "ORDER BY p.createdAt DESC"
    )
    Page<Post> findPublicCommunityFeed(Pageable pageable);

    List<Post> findByUserIdAndTags_Id(Long userId, Long tagId);

    @Query("SELECT t.id, COUNT(DISTINCT p.id) FROM Post p JOIN p.tags t WHERE p.userId = :userId GROUP BY t.id")
    List<Object[]> countPostsByTagForUser(@Param("userId") Long userId);

    @Query("SELECT COUNT(p) FROM Post p WHERE p.userId = :userId AND p.tags IS EMPTY")
    long countUntaggedPostsByUserId(@Param("userId") Long userId);

    @Query("SELECT p.platform, COUNT(p) FROM Post p WHERE p.userId = :userId GROUP BY p.platform")
    List<Object[]> countPostsByPlatformForUser(@Param("userId") Long userId);

    long countByUserId(Long userId);
    long countByUrl(String url);
}
