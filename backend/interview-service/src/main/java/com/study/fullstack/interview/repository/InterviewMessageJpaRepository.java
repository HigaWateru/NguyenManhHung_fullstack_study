package com.study.fullstack.interview.repository;

import com.study.fullstack.interview.entity.InterviewMessageEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InterviewMessageJpaRepository extends JpaRepository<InterviewMessageEntity, UUID> {
    List<InterviewMessageEntity> findBySessionIdOrderByTurnOrderAsc(UUID sessionId);
}
