package com.study.fullstack.interview.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "interview_sessions", schema = "interview")
@DynamicUpdate
public class InterviewSessionEntity {

    @Id
    @Column(name = "id", nullable = false)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "track_slug", nullable = false, length = 80)
    private String trackSlug;

    @Column(name = "target_role", nullable = false, length = 120)
    private String targetRole;

    @Column(name = "bank_id", length = 64)
    private String bankId;

    @Column(name = "bank_visibility", length = 32)
    private String bankVisibility;

    @Column(name = "mode", nullable = false, length = 32)
    private String mode;

    @Column(name = "communication_mode", nullable = false, length = 16)
    private String communicationMode;

    @Column(name = "interview_language", nullable = false, length = 8)
    private String interviewLanguage;

    @Column(name = "interviewer_persona", nullable = false, length = 32)
    private String interviewerPersona;

    @Column(name = "programming_language", nullable = false, length = 32)
    private String programmingLanguage;

    @Column(name = "target_level", nullable = false, length = 32)
    private String targetLevel;

    @Column(name = "current_phase", nullable = false, length = 32)
    private String currentPhase;

    @Column(name = "difficulty_level", nullable = false)
    private int difficultyLevel;

    @Column(name = "tool_steps_used", nullable = false)
    private int toolStepsUsed;

    @Column(name = "tokens_used", nullable = false)
    private int tokensUsed;

    @Column(name = "tab_switch_count", nullable = false)
    private int tabSwitchCount;

    @Column(name = "sandbox_id", length = 64)
    private String sandboxId;

    @Column(name = "status", nullable = false, length = 32)
    private String status;

    @Column(name = "overall_score")
    private Integer overallScore;

    @Column(name = "recommendation", length = 40)
    private String recommendation;

    @Column(name = "latest_judge0_json", columnDefinition = "TEXT")
    private String latestJudge0Json;

    @Column(name = "integrity_signals", nullable = false, columnDefinition = "TEXT")
    private String integritySignals;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    public InterviewSessionEntity() {
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getTrackSlug() { return trackSlug; }
    public void setTrackSlug(String trackSlug) { this.trackSlug = trackSlug; }
    public String getTargetRole() { return targetRole; }
    public void setTargetRole(String targetRole) { this.targetRole = targetRole; }
    public String getBankId() { return bankId; }
    public void setBankId(String bankId) { this.bankId = bankId; }
    public String getBankVisibility() { return bankVisibility; }
    public void setBankVisibility(String bankVisibility) { this.bankVisibility = bankVisibility; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public String getCommunicationMode() { return communicationMode; }
    public void setCommunicationMode(String communicationMode) { this.communicationMode = communicationMode; }
    public String getInterviewLanguage() { return interviewLanguage; }
    public void setInterviewLanguage(String interviewLanguage) { this.interviewLanguage = interviewLanguage; }
    public String getInterviewerPersona() { return interviewerPersona; }
    public void setInterviewerPersona(String interviewerPersona) { this.interviewerPersona = interviewerPersona; }
    public String getProgrammingLanguage() { return programmingLanguage; }
    public void setProgrammingLanguage(String programmingLanguage) { this.programmingLanguage = programmingLanguage; }
    public String getTargetLevel() { return targetLevel; }
    public void setTargetLevel(String targetLevel) { this.targetLevel = targetLevel; }
    public String getCurrentPhase() { return currentPhase; }
    public void setCurrentPhase(String currentPhase) { this.currentPhase = currentPhase; }
    public int getDifficultyLevel() { return difficultyLevel; }
    public void setDifficultyLevel(int difficultyLevel) { this.difficultyLevel = difficultyLevel; }
    public int getToolStepsUsed() { return toolStepsUsed; }
    public void setToolStepsUsed(int toolStepsUsed) { this.toolStepsUsed = toolStepsUsed; }
    public int getTokensUsed() { return tokensUsed; }
    public void setTokensUsed(int tokensUsed) { this.tokensUsed = tokensUsed; }
    public int getTabSwitchCount() { return tabSwitchCount; }
    public void setTabSwitchCount(int tabSwitchCount) { this.tabSwitchCount = tabSwitchCount; }
    public String getSandboxId() { return sandboxId; }
    public void setSandboxId(String sandboxId) { this.sandboxId = sandboxId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Integer getOverallScore() { return overallScore; }
    public void setOverallScore(Integer overallScore) { this.overallScore = overallScore; }
    public String getRecommendation() { return recommendation; }
    public void setRecommendation(String recommendation) { this.recommendation = recommendation; }
    public String getLatestJudge0Json() { return latestJudge0Json; }
    public void setLatestJudge0Json(String latestJudge0Json) { this.latestJudge0Json = latestJudge0Json; }
    public String getIntegritySignals() { return integritySignals; }
    public void setIntegritySignals(String integritySignals) { this.integritySignals = integritySignals; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getFinishedAt() { return finishedAt; }
    public void setFinishedAt(Instant finishedAt) { this.finishedAt = finishedAt; }
}
