package com.study.fullstack.content.repository;

import com.study.fullstack.content.entity.KnowledgeSyncDocumentEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface KnowledgeSyncDocumentJpaRepository extends JpaRepository<KnowledgeSyncDocumentEntity, String> {
    List<KnowledgeSyncDocumentEntity> findAllByOrderByLessonSlugAsc();
}
