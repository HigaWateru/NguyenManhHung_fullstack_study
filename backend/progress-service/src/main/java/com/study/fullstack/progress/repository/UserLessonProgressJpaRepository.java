package com.study.fullstack.progress.repository;

import com.study.fullstack.progress.entity.UserLessonProgressEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserLessonProgressJpaRepository extends JpaRepository<UserLessonProgressEntity, String> {
    List<UserLessonProgressEntity> findByUserIdOrderByUpdatedAtDesc(UUID userId);

    Optional<UserLessonProgressEntity> findByUserIdAndLessonSlug(UUID userId, String lessonSlug);
}
