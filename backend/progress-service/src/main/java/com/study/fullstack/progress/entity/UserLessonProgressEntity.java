package com.study.fullstack.progress.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.UUID;

/**
 * Per-user lesson completion, best coding score, and quiz score persisted in schema progress.
 */
@Entity
@Table(
        name = "user_lesson_progress",
        schema = "progress",
        uniqueConstraints = @UniqueConstraint(name = "uk_user_lesson_progress", columnNames = {"user_id", "lesson_slug"})
)
@DynamicUpdate
public class UserLessonProgressEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "lesson_slug", nullable = false, length = 150)
    private String lessonSlug;

    @Column(nullable = false, length = 32)
    private String status = "IN_PROGRESS";

    @Column(name = "best_score", nullable = false)
    private int bestScore = 0;

    @Column(name = "quiz_score")
    private Integer quizScore;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UserLessonProgressEntity() {
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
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

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public int getBestScore() {
        return bestScore;
    }

    public void setBestScore(int bestScore) {
        this.bestScore = bestScore;
    }

    public Integer getQuizScore() {
        return quizScore;
    }

    public void setQuizScore(Integer quizScore) {
        this.quizScore = quizScore;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
