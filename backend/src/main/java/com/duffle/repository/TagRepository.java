package com.duffle.repository;

import com.duffle.model.Tag;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TagRepository extends JpaRepository<Tag, Long> {
    List<Tag> findByUserIdOrderByNameAsc(Long userId);
    Optional<Tag> findByUserIdAndName(Long userId, String name);
    Optional<Tag> findByIdAndUserId(Long id, Long userId);
    List<Tag> findByUserIdAndNameIn(Long userId, Collection<String> names);
}

