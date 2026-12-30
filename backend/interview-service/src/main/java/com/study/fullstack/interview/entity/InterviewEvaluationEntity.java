package com.study.fullstack.interview.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "interview_evaluations", schema = "interview")
@DynamicUpdate
public class InterviewEvaluationEntity {

    @Id
    @Column(name = "id", nullable = false)
    private UUID id;

    @Column(name = "session_id", nullable = false, unique = true)
    private UUID sessionId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "overall_score", nullable = false)
    private int overallScore;

    @Column(name = "recommendation", nullable = false, length = 40)
    private String recommendation;

    @Column(name = "estimated_level", nullable = false, length = 32)
    private String estimatedLevel;

    @Column(name = "level_confidence", nullable = false)
    private int levelConfidence;

    @Column(name = "private_invite_isolated", nullable = false)
    private boolean privateInviteIsolated;

    @Column(name = "scorecard_json", nullable = false, columnDefinition = "TEXT")
    private String scorecardJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public InterviewEvaluationEntity() {
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getSessionId() { return sessionId; }
    public void setSessionId(UUID sessionId) { this.sessionId = sessionId; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public int getOverallScore() { return overallScore; }
    public void setOverallScore(int overallScore) { this.overallScore = overallScore; }
    public String getRecommendation() { return recommendation; }
    public void setRecommendation(String recommendation) { this.recommendation = recommendation; }
    public String getEstimatedLevel() { return estimatedLevel; }
    public void setEstimatedLevel(String estimatedLevel) { this.estimatedLevel = estimatedLevel; }
    public int getLevelConfidence() { return levelConfidence; }
    public void setLevelConfidence(int levelConfidence) { this.levelConfidence = levelConfidence; }
    public boolean isPrivateInviteIsolated() { return privateInviteIsolated; }
    public void setPrivateInviteIsolated(boolean privateInviteIsolated) { this.privateInviteIsolated = privateInviteIsolated; }
    public String getScorecardJson() { return scorecardJson; }
    public void setScorecardJson(String scorecardJson) { this.scorecardJson = scorecardJson; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
