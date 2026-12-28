package com.study.fullstack.content.repository;

import com.study.fullstack.content.entity.KnowledgeChunkEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface KnowledgeChunkJpaRepository extends JpaRepository<KnowledgeChunkEntity, String> {
    List<KnowledgeChunkEntity> findByLessonSlugOrderByChunkIndexAsc(String lessonSlug);
    void deleteByLessonSlug(String lessonSlug);
}
