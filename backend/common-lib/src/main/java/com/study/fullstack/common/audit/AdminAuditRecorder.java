package com.study.fullstack.common.audit;

import java.util.Map;
import java.util.UUID;

/**
 * Shared append-only audit recorder contract so auth-service, content-service,
 * and interview-service can record admin actions without circular dependencies.
 */
public interface AdminAuditRecorder {

    void record(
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
    );
}
