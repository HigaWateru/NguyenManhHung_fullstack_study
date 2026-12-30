package com.study.fullstack.interview.repository;

import com.study.fullstack.interview.entity.InterviewSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InterviewSessionJpaRepository extends JpaRepository<InterviewSessionEntity, UUID> {
    List<InterviewSessionEntity> findByUserIdOrderByStartedAtDesc(UUID userId);
}
