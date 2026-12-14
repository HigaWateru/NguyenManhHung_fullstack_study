package com.study.fullstack.sandbox.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.UUID;

/**
 * Phiên làm việc Web IDE & Linux Terminal được lưu trữ trong schema sandbox.
 */
@Entity
@Table(name = "sandbox_sessions", schema = "sandbox")
@DynamicUpdate
public class SandboxSessionEntity {

    @Id
    @Column(name = "sandbox_id", length = 64)
    private String sandboxId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "lesson_slug", nullable = false, length = 150)
    private String lessonSlug;

    @Column(name = "exercise_id", length = 64)
    private String exerciseId;

    @Column(nullable = false, length = 40)
    private String environment = "java-gradle";

    @Column(name = "execution_mode", nullable = false, length = 40)
    private String executionMode = "JUDGE0_EXECUTION";

    @Column(nullable = false, length = 32)
    private String status = "RUNNING";

    @Column(name = "working_directory", nullable = false, length = 255)
    private String workingDirectory = "/workspace";

    @Column(name = "files_json", columnDefinition = "TEXT")
    private String filesJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public SandboxSessionEntity() {
    }

    public String getSandboxId() {
        return sandboxId;
    }

    public void setSandboxId(String sandboxId) {
        this.sandboxId = sandboxId;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public String getLessonSlug() {
        return lessonSlug;
    }

    public void setLessonSlug(String lessonSlug) {
        this.lessonSlug = lessonSlug;
    }

    public String getExerciseId() {
        return exerciseId;
    }

    public void setExerciseId(String exerciseId) {
        this.exerciseId = exerciseId;
    }

    public String getEnvironment() {
        return environment;
    }

    public void setEnvironment(String environment) {
        this.environment = environment;
    }

    public String getExecutionMode() {
        return executionMode;
    }

    public void setExecutionMode(String executionMode) {
        this.executionMode = executionMode;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getWorkingDirectory() {
        return workingDirectory;
    }

    public void setWorkingDirectory(String workingDirectory) {
        this.workingDirectory = workingDirectory;
    }

    public String getFilesJson() {
        return filesJson;
    }

    public void setFilesJson(String filesJson) {
        this.filesJson = filesJson;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
