package com.study.fullstack.sandbox.repository;

import com.study.fullstack.sandbox.entity.SandboxExecutionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SandboxExecutionJpaRepository extends JpaRepository<SandboxExecutionEntity, UUID> {

    List<SandboxExecutionEntity> findTop15BySandboxIdOrderByExecutedAtDesc(String sandboxId);
}
