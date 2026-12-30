package com.study.fullstack.progress.repository;

import com.study.fullstack.progress.entity.FlashcardEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FlashcardJpaRepository extends JpaRepository<FlashcardEntity, String> {
    List<FlashcardEntity> findByUserIdOrderByNextReviewDateAscIdAsc(UUID userId);

    Optional<FlashcardEntity> findByIdAndUserId(String id, UUID userId);

    long countByUserId(UUID userId);
}
