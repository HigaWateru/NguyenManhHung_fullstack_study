package com.study.fullstack.interview.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_career_readiness", schema = "interview")
@DynamicUpdate
public class UserCareerReadinessEntity {

    @Id
    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "estimated_level", nullable = false, length = 32)
    private String estimatedLevel;

    @Column(name = "level_confidence", nullable = false)
    private int levelConfidence;

    @Column(name = "weighted_score", nullable = false)
    private int weightedScore;

    @Column(name = "evaluated_sessions", nullable = false)
    private int evaluatedSessions;

    @Column(name = "assessment_json", nullable = false, columnDefinition = "TEXT")
    private String assessmentJson;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UserCareerReadinessEntity() {
    }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getEstimatedLevel() { return estimatedLevel; }
    public void setEstimatedLevel(String estimatedLevel) { this.estimatedLevel = estimatedLevel; }
    public int getLevelConfidence() { return levelConfidence; }
    public void setLevelConfidence(int levelConfidence) { this.levelConfidence = levelConfidence; }
    public int getWeightedScore() { return weightedScore; }
    public void setWeightedScore(int weightedScore) { this.weightedScore = weightedScore; }
    public int getEvaluatedSessions() { return evaluatedSessions; }
    public void setEvaluatedSessions(int evaluatedSessions) { this.evaluatedSessions = evaluatedSessions; }
    public String getAssessmentJson() { return assessmentJson; }
    public void setAssessmentJson(String assessmentJson) { this.assessmentJson = assessmentJson; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
