package com.study.fullstack.content.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.util.Objects;

/**
 * Thực thể Lesson áp dụng chuẩn JPA từ Knowledge Base:
 * - Đổi mặc định của @ManyToOne từ EAGER sang FetchType.LAZY để ngăn tải thừa dữ liệu.
 */
@Entity
@Table(name = "lessons", schema = "content")
@DynamicUpdate
public class LessonEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false, unique = true, length = 150)
    private String slug;

    @Column(nullable = false)
    private String title;

    @Column(name = "source_path", length = 500)
    private String sourcePath;

    @Column(name = "reading_markdown", columnDefinition = "TEXT", nullable = false)
    private String readingMarkdown;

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
    public String getSlug() { return slug; }
    public String getTitle() { return title; }
    public String getSourcePath() { return sourcePath; }
    public String getReadingMarkdown() { return readingMarkdown; }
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

