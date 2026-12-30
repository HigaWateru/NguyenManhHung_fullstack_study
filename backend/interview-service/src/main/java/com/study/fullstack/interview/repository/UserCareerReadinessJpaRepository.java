package com.study.fullstack.interview.repository;

import com.study.fullstack.interview.entity.UserCareerReadinessEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface UserCareerReadinessJpaRepository extends JpaRepository<UserCareerReadinessEntity, UUID> {
}
