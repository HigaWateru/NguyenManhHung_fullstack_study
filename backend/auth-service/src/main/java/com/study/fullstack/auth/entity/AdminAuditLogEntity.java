package com.study.fullstack.auth.entity;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Append-only audit log for sensitive Admin Console actions (auth.admin_audit_logs).
 */
@Entity
@Table(name = "admin_audit_logs", schema = "auth")
public class AdminAuditLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "actor_admin_id")
    private UUID actorAdminId;

    @Column(name = "actor_email", nullable = false, length = 255)
    private String actorEmail;

    @Column(name = "actor_name", nullable = false, length = 150)
    private String actorName;

    @Column(name = "action", nullable = false, length = 80)
    private String action;

    @Column(name = "target_type", nullable = false, length = 40)
    private String targetType;

    @Column(name = "target_label", nullable = false, length = 255)
    private String targetLabel;

    @Column(name = "reason", nullable = false, columnDefinition = "TEXT")
    private String reason;

    @Column(name = "before_snapshot_json", nullable = false, columnDefinition = "TEXT")
    private String beforeSnapshotJson = "{}";

    @Column(name = "after_snapshot_json", nullable = false, columnDefinition = "TEXT")
    private String afterSnapshotJson = "{}";

    @Column(name = "ip_address", nullable = false, length = 64)
    private String ipAddress = "127.0.0.1";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.beforeSnapshotJson == null || this.beforeSnapshotJson.isBlank()) {
            this.beforeSnapshotJson = "{}";
        }
        if (this.afterSnapshotJson == null || this.afterSnapshotJson.isBlank()) {
            this.afterSnapshotJson = "{}";
        }
        if (this.ipAddress == null || this.ipAddress.isBlank()) {
            this.ipAddress = "127.0.0.1";
        }
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getActorAdminId() { return actorAdminId; }
    public void setActorAdminId(UUID actorAdminId) { this.actorAdminId = actorAdminId; }
    public String getActorEmail() { return actorEmail; }
    public void setActorEmail(String actorEmail) { this.actorEmail = actorEmail; }
    public String getActorName() { return actorName; }
    public void setActorName(String actorName) { this.actorName = actorName; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }
    public String getTargetLabel() { return targetLabel; }
    public void setTargetLabel(String targetLabel) { this.targetLabel = targetLabel; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getBeforeSnapshotJson() { return beforeSnapshotJson; }
    public void setBeforeSnapshotJson(String beforeSnapshotJson) { this.beforeSnapshotJson = beforeSnapshotJson; }
    public String getAfterSnapshotJson() { return afterSnapshotJson; }
    public void setAfterSnapshotJson(String afterSnapshotJson) { this.afterSnapshotJson = afterSnapshotJson; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
