package com.study.fullstack.content.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.Objects;

/**
 * Thực thể Lesson áp dụng chuẩn JPA từ Knowledge Base và hỗ trợ nguồn kép Hybrid
 * (`KB_SYNC` vs `ADMIN_MANAGED`) cho Cổng Quản trị Content Studio.
 */
@Entity
@Table(name = "lessons", schema = "content")
@DynamicUpdate
public class LessonEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "course_slug", length = 120)
    private String courseSlug;

    @Column(nullable = false, unique = true, length = 150)
    private String slug;

    @Column(nullable = false)
    private String title;

    @Column(name = "source_path", length = 500)
    private String sourcePath;

    @Column(name = "content_source", nullable = false, length = 32, columnDefinition = "varchar(32) default 'KB_SYNC'")
    private String contentSource = "KB_SYNC";

    @Column(name = "reading_markdown", columnDefinition = "TEXT", nullable = false)
    private String readingMarkdown;

    @Column(name = "original_kb_markdown", columnDefinition = "TEXT")
    private String originalKbMarkdown;

    @Column(name = "video_status", nullable = false, length = 32, columnDefinition = "varchar(32) default 'COMING_SOON'")
    private String videoStatus = "COMING_SOON";

    @Column(name = "video_url", length = 500)
    private String videoUrl;

    @Column(name = "quizzes_json", columnDefinition = "TEXT")
    private String quizzesJson;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id")
    private CourseEntity course;

    public LessonEntity() {}

    public LessonEntity(String id, String slug, String title, String sourcePath, String readingMarkdown) {
        this.id = id;
        this.slug = slug;
        this.title = title;
        this.sourcePath = sourcePath;
        this.readingMarkdown = readingMarkdown;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getCourseSlug() { return courseSlug; }
    public void setCourseSlug(String courseSlug) { this.courseSlug = courseSlug; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSourcePath() { return sourcePath; }
    public void setSourcePath(String sourcePath) { this.sourcePath = sourcePath; }
    public String getContentSource() { return contentSource != null && !contentSource.isBlank() ? contentSource : "KB_SYNC"; }
    public void setContentSource(String contentSource) { this.contentSource = contentSource; }
    public String getReadingMarkdown() { return readingMarkdown; }
    public void setReadingMarkdown(String readingMarkdown) { this.readingMarkdown = readingMarkdown; }
    public String getOriginalKbMarkdown() { return originalKbMarkdown; }
    public void setOriginalKbMarkdown(String originalKbMarkdown) { this.originalKbMarkdown = originalKbMarkdown; }
    public String getVideoStatus() { return videoStatus != null && !videoStatus.isBlank() ? videoStatus : "COMING_SOON"; }
    public void setVideoStatus(String videoStatus) { this.videoStatus = videoStatus; }
    public String getVideoUrl() { return videoUrl; }
    public void setVideoUrl(String videoUrl) { this.videoUrl = videoUrl; }
    public String getQuizzesJson() { return quizzesJson; }
    public void setQuizzesJson(String quizzesJson) { this.quizzesJson = quizzesJson; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
    public CourseEntity getCourse() { return course; }
    public void setCourse(CourseEntity course) { this.course = course; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof LessonEntity that)) return false;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
