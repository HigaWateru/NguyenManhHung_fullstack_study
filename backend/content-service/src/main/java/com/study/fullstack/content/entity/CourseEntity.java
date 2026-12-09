package com.study.fullstack.content.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.DynamicUpdate;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Thực thể Course áp dụng chuẩn JPA & Hibernate từ Knowledge Base/2-Backend/Spring-Data-JPA-Hibernate.md:
 * - @DynamicUpdate: Chỉ sinh câu lệnh SQL UPDATE cho các cột thực sự thay đổi.
 * - @OneToMany(fetch = FetchType.LAZY) + @BatchSize(size = 20): Tránh lỗi N+1 Select Problem.
 * - Helper methods addLesson / removeLesson: Duy trì tính đồng bộ của quan hệ 2 chiều (Bidirectional).
 */
@Entity
@Table(name = "courses", schema = "content")
@DynamicUpdate
public class CourseEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "track_slug", nullable = false, length = 120)
    private String trackSlug;

    @Column(nullable = false, unique = true, length = 120)
    private String slug;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, length = 64)
    private String level;

    @Column(columnDefinition = "TEXT")
    private String summary;

    @OneToMany(mappedBy = "course", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @BatchSize(size = 20)
    private List<LessonEntity> lessons = new ArrayList<>();

    public CourseEntity() {}

    public CourseEntity(String id, String trackSlug, String slug, String title, String level, String summary) {
        this.id = id;
        this.trackSlug = trackSlug;
        this.slug = slug;
        this.title = title;
        this.level = level;
        this.summary = summary;
    }

    public void addLesson(LessonEntity lesson) {
        lessons.add(lesson);
        lesson.setCourse(this);
    }

    public void removeLesson(LessonEntity lesson) {
        lessons.remove(lesson);
        lesson.setCourse(null);
    }

    public String getId() { return id; }
    public String getTrackSlug() { return trackSlug; }
    public String getSlug() { return slug; }
    public String getTitle() { return title; }
    public String getLevel() { return level; }
    public String getSummary() { return summary; }
    public List<LessonEntity> getLessons() { return lessons; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof CourseEntity that)) return false;
        return Objects.equals(id, that.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}

