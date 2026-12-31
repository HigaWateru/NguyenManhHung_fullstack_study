package com.study.fullstack.content.repository;

import com.study.fullstack.content.entity.LessonEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LessonJpaRepository extends JpaRepository<LessonEntity, String> {

    Optional<LessonEntity> findBySlugIgnoreCase(String slug);

    List<LessonEntity> findAllByOrderBySlugAsc();
}
