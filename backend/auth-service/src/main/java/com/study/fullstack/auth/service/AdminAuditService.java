package com.study.fullstack.auth.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.auth.entity.AdminAuditLogEntity;
import com.study.fullstack.auth.model.AdminAuthDtos.AdminAuditLogDto;
import com.study.fullstack.auth.repository.AdminAuditLogJpaRepository;
import com.study.fullstack.common.audit.AdminAuditRecorder;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Primary
public class AdminAuditService implements AdminAuditRecorder {

    private final AdminAuditLogJpaRepository auditLogRepository;
    private final ObjectMapper objectMapper;

    public AdminAuditService(
            AdminAuditLogJpaRepository auditLogRepository,
            ObjectMapper objectMapper
    ) {
        this.auditLogRepository = auditLogRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void record(
            UUID actorAdminId,
            String actorEmail,
            String actorName,
            String action,
            String targetType,
            String targetLabel,
            String reason,
            Map<String, Object> beforeSnapshot,
            Map<String, Object> afterSnapshot,
            String ipAddress
    ) {
        AdminAuditLogEntity entity = new AdminAuditLogEntity();
        entity.setActorAdminId(actorAdminId);
        entity.setActorEmail(nonBlank(actorEmail, "admin@fullstack.local"));
        entity.setActorName(nonBlank(actorName, "Platform Administrator"));
        entity.setAction(nonBlank(action, "ADMIN_ACTION"));
        entity.setTargetType(nonBlank(targetType, "SYSTEM"));
        entity.setTargetLabel(nonBlank(targetLabel, "-"));
        entity.setReason(nonBlank(reason, "Thao tác từ Cổng Quản trị."));
        entity.setBeforeSnapshotJson(writeJson(beforeSnapshot));
        entity.setAfterSnapshotJson(writeJson(afterSnapshot));
        entity.setIpAddress(nonBlank(ipAddress, "127.0.0.1"));
        entity.setCreatedAt(Instant.now());
        auditLogRepository.save(entity);
    }

    @Transactional(readOnly = true)
    public List<AdminAuditLogDto> listLogs(String targetType) {
        List<AdminAuditLogEntity> entities = (targetType == null || targetType.isBlank() || "ALL".equalsIgnoreCase(targetType))
                ? auditLogRepository.findTop200ByOrderByCreatedAtDesc()
                : auditLogRepository.findTop200ByTargetTypeIgnoreCaseOrderByCreatedAtDesc(targetType.trim());
        return entities.stream().map(this::toDto).toList();
    }

    private AdminAuditLogDto toDto(AdminAuditLogEntity entity) {
        return new AdminAuditLogDto(
                entity.getId().toString(),
                entity.getActorEmail(),
                entity.getActorName(),
                entity.getAction(),
                entity.getTargetType(),
                entity.getTargetLabel(),
                entity.getReason(),
                readJsonMap(entity.getBeforeSnapshotJson()),
                readJsonMap(entity.getAfterSnapshotJson()),
                entity.getIpAddress(),
                entity.getCreatedAt() != null ? entity.getCreatedAt().toString() : Instant.now().toString()
        );
    }

    private String writeJson(Map<String, Object> snapshot) {
        try {
            return objectMapper.writeValueAsString(snapshot != null ? snapshot : Map.of());
        } catch (Exception ex) {
            return "{}";
        }
    }

    private Map<String, Object> readJsonMap(String json) {
        if (json == null || json.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return Map.of();
        }
    }

    private static String nonBlank(String value, String fallback) {
        return (value != null && !value.isBlank()) ? value.trim() : fallback;
    }
}
