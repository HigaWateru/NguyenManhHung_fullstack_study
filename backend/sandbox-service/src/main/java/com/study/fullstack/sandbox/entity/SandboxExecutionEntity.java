package com.study.fullstack.sandbox.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

/**
 * Lịch sử biên dịch Judge0 CE hoặc kiểm tra Linux Terminal theo phiên sandbox.
 */
@Entity
@Table(name = "judge0_executions", schema = "sandbox")
public class SandboxExecutionEntity {

    @Id
    private UUID id;

    @Column(name = "sandbox_id", nullable = false, length = 64)
    private String sandboxId;

    @Column(name = "exercise_id", length = 64)
    private String exerciseId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "engine_mode", nullable = false, length = 40)
    private String engineMode = "JUDGE0_LIVE";

    @Column(name = "language_id", nullable = false)
    private int languageId;

    @Column(name = "status_id", nullable = false)
    private int statusId;

    @Column(name = "status_label", nullable = false, length = 40)
    private String statusLabel;

    @Column(name = "time_ms", nullable = false)
    private int timeMs;

    @Column(name = "memory_kb", nullable = false)
    private int memoryKb;

    @Column(name = "passed_cases", nullable = false)
    private int passedCases;

    @Column(name = "total_cases", nullable = false)
    private int totalCases;

    @Column(columnDefinition = "TEXT")
    private String stdout;

    @Column(columnDefinition = "TEXT")
    private String stderr;

    @Column(name = "compile_output", columnDefinition = "TEXT")
    private String compileOutput;

    @Column(name = "executed_at", nullable = false)
    private Instant executedAt = Instant.now();

    public SandboxExecutionEntity() {
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getSandboxId() {
        return sandboxId;
    }

    public void setSandboxId(String sandboxId) {
        this.sandboxId = sandboxId;
    }

    public String getExerciseId() {
        return exerciseId;
    }

    public void setExerciseId(String exerciseId) {
        this.exerciseId = exerciseId;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public String getEngineMode() {
        return engineMode;
    }

    public void setEngineMode(String engineMode) {
        this.engineMode = engineMode;
    }

    public int getLanguageId() {
        return languageId;
    }

    public void setLanguageId(int languageId) {
        this.languageId = languageId;
    }

    public int getStatusId() {
        return statusId;
    }

    public void setStatusId(int statusId) {
        this.statusId = statusId;
    }

    public String getStatusLabel() {
        return statusLabel;
    }

    public void setStatusLabel(String statusLabel) {
        this.statusLabel = statusLabel;
    }

    public int getTimeMs() {
        return timeMs;
    }

    public void setTimeMs(int timeMs) {
        this.timeMs = timeMs;
    }

    public int getMemoryKb() {
        return memoryKb;
    }

    public void setMemoryKb(int memoryKb) {
        this.memoryKb = memoryKb;
    }

    public int getPassedCases() {
        return passedCases;
    }

    public void setPassedCases(int passedCases) {
        this.passedCases = passedCases;
    }

    public int getTotalCases() {
        return totalCases;
    }

    public void setTotalCases(int totalCases) {
        this.totalCases = totalCases;
    }

    public String getStdout() {
        return stdout;
    }

    public void setStdout(String stdout) {
        this.stdout = stdout;
    }

    public String getStderr() {
        return stderr;
    }

    public void setStderr(String stderr) {
        this.stderr = stderr;
    }

    public String getCompileOutput() {
        return compileOutput;
    }

    public void setCompileOutput(String compileOutput) {
        this.compileOutput = compileOutput;
    }

    public Instant getExecutedAt() {
        return executedAt;
    }

    public void setExecutedAt(Instant executedAt) {
        this.executedAt = executedAt;
    }
}
