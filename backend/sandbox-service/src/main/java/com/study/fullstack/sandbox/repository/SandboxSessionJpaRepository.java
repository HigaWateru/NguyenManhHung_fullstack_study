package com.study.fullstack.sandbox.repository;

import com.study.fullstack.sandbox.entity.SandboxSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SandboxSessionJpaRepository extends JpaRepository<SandboxSessionEntity, String> {
}
