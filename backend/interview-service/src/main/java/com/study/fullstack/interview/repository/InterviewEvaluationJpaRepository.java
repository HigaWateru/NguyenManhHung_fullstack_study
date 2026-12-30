package com.study.fullstack.interview.repository;

import com.study.fullstack.interview.entity.InterviewEvaluationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InterviewEvaluationJpaRepository extends JpaRepository<InterviewEvaluationEntity, UUID> {
    Optional<InterviewEvaluationEntity> findBySessionId(UUID sessionId);
    List<InterviewEvaluationEntity> findByUserIdAndPrivateInviteIsolatedFalseOrderByCreatedAtDesc(UUID userId);
}
