package com.study.fullstack.content.repository;

import com.study.fullstack.content.entity.CourseEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CourseJpaRepository extends JpaRepository<CourseEntity, String> {

    /**
     * Giải quyết triệt để lỗi N+1 Select Problem bằng JOIN FETCH
     * (theo Knowledge Base/2-Backend/Spring-Data-JPA-Hibernate.md).
     */
    @Query("SELECT DISTINCT c FROM CourseEntity c LEFT JOIN FETCH c.lessons")
    List<CourseEntity> findAllWithLessons();

    @Query("SELECT c FROM CourseEntity c LEFT JOIN FETCH c.lessons WHERE c.slug = :slug")
    Optional<CourseEntity> findBySlugWithLessons(String slug);
}

