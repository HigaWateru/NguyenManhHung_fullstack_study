package com.study.fullstack.auth.repository;

import com.study.fullstack.auth.entity.LearnerPreferenceEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface LearnerPreferenceJpaRepository extends JpaRepository<LearnerPreferenceEntity, UUID> {
}
