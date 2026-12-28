package com.study.fullstack.content.repository;

import com.study.fullstack.content.entity.KnowledgeSyncLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface KnowledgeSyncLogJpaRepository extends JpaRepository<KnowledgeSyncLogEntity, String> {
    List<KnowledgeSyncLogEntity> findTop20ByOrderBySyncedAtDesc();
}
