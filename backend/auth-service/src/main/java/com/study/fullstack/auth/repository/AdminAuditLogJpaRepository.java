package com.study.fullstack.auth.repository;

import com.study.fullstack.auth.entity.AdminAuditLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AdminAuditLogJpaRepository extends JpaRepository<AdminAuditLogEntity, UUID> {

    List<AdminAuditLogEntity> findTop200ByOrderByCreatedAtDesc();

    List<AdminAuditLogEntity> findTop200ByTargetTypeIgnoreCaseOrderByCreatedAtDesc(String targetType);
}
