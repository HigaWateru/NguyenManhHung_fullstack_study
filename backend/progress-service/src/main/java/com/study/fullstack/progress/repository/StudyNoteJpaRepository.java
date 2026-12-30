package com.study.fullstack.progress.repository;

import com.study.fullstack.progress.entity.StudyNoteEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudyNoteJpaRepository extends JpaRepository<StudyNoteEntity, String> {
    List<StudyNoteEntity> findByUserIdOrderByCreatedAtDesc(UUID userId);

    List<StudyNoteEntity> findByUserIdAndLessonSlugOrderByCreatedAtDesc(UUID userId, String lessonSlug);

    Optional<StudyNoteEntity> findByIdAndUserId(String id, UUID userId);
}
