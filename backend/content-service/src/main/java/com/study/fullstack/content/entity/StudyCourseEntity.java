package com.study.fullstack.content.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.Objects;

/**
 * Thực thể StudyCourse (Khóa ôn theo Vị trí, Ngôn ngữ hoặc Doanh nghiệp) trong schema content.
 */
@Entity
@Table(name = "study_courses", schema = "content")
@DynamicUpdate
public class StudyCourseEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false, unique = true, length = 120)
    private String slug;

    @Column(name = "track_slug", length = 120)
    private String trackSlug;

    @Column(nullable = false, length = 32)
    private String category;

    @Column(nullable = false, length = 32)
    private String visibility = "CORE";

    @Column(nullable = false, length = 255)
    private String title;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String summary;

    @Column(name = "target_role", length = 100)
    private String targetRole;

    @Column(name = "primary_language", nullable = false, length = 100)
    private String primaryLanguage;

    @Column(name = "target_company", length = 150)
    private String targetCompany;

    @Column(nullable = false, length = 64)
    private String level;

    @Column(name = "estimated_hours", nullable = false)
    private int estimatedHours = 10;

    @Column(name = "linked_question_bank_id", length = 64)
    private String linkedQuestionBankId;

    @Column(name = "tags_csv", length = 500)
    private String tagsCsv;

    @Column(name = "outcomes_json", columnDefinition = "TEXT")
    private String outcomesJson;

    @Column(name = "lesson_slugs_json", columnDefinition = "TEXT")
    private String lessonSlugsJson;

    @Column(name = "order_index", nullable = false)
    private int orderIndex = 0;

    @Column(name = "publish_status", nullable = false, length = 32, columnDefinition = "varchar(32) default 'PUBLISHED'")
    private String publishStatus = "PUBLISHED";

    @Column(name = "review_status", nullable = false, length = 32, columnDefinition = "varchar(32) default 'APPROVED'")
    private String reviewStatus = "APPROVED";

    @Column(name = "reviewed_reason", columnDefinition = "TEXT")
    private String reviewedReason;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public StudyCourseEntity() {
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getSlug() {
        return slug;
    }

    public void setSlug(String slug) {
        this.slug = slug;
    }

    public String getTrackSlug() {
        return trackSlug;
    }

    public void setTrackSlug(String trackSlug) {
        this.trackSlug = trackSlug;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getVisibility() {
        return visibility;
    }

    public void setVisibility(String visibility) {
        this.visibility = visibility;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getTargetRole() {
        return targetRole;
    }

    public void setTargetRole(String targetRole) {
        this.targetRole = targetRole;
    }

    public String getPrimaryLanguage() {
        return primaryLanguage;
    }

    public void setPrimaryLanguage(String primaryLanguage) {
        this.primaryLanguage = primaryLanguage;
    }

    public String getTargetCompany() {
        return targetCompany;
    }

    public void setTargetCompany(String targetCompany) {
        this.targetCompany = targetCompany;
    }

    public String getLevel() {
        return level;
    }

    public void setLevel(String level) {
        this.level = level;
    }

    public int getEstimatedHours() {
        return estimatedHours;
    }

    public void setEstimatedHours(int estimatedHours) {
        this.estimatedHours = estimatedHours;
    }

    public String getLinkedQuestionBankId() {
        return linkedQuestionBankId;
    }

    public void setLinkedQuestionBankId(String linkedQuestionBankId) {
        this.linkedQuestionBankId = linkedQuestionBankId;
    }

    public String getTagsCsv() {
        return tagsCsv;
    }

    public void setTagsCsv(String tagsCsv) {
        this.tagsCsv = tagsCsv;
    }

    public String getOutcomesJson() {
        return outcomesJson;
    }

    public void setOutcomesJson(String outcomesJson) {
        this.outcomesJson = outcomesJson;
    }

    public String getLessonSlugsJson() {
        return lessonSlugsJson;
    }

    public void setLessonSlugsJson(String lessonSlugsJson) {
        this.lessonSlugsJson = lessonSlugsJson;
    }

    public int getOrderIndex() {
        return orderIndex;
    }

    public void setOrderIndex(int orderIndex) {
        this.orderIndex = orderIndex;
    }

    public String getPublishStatus() {
        return publishStatus != null && !publishStatus.isBlank() ? publishStatus : "PUBLISHED";
    }

    public void setPublishStatus(String publishStatus) {
        this.publishStatus = publishStatus;
    }

    public String getReviewStatus() {
        return reviewStatus != null && !reviewStatus.isBlank() ? reviewStatus : "APPROVED";
    }

    public void setReviewStatus(String reviewStatus) {
        this.reviewStatus = reviewStatus;
    }

    public String getReviewedReason() {
        return reviewedReason;
    }

    public void setReviewedReason(String reviewedReason) {
        this.reviewedReason = reviewedReason;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof StudyCourseEntity that)) return false;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
