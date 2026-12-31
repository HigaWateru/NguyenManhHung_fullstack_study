package com.study.fullstack.content.repository;

import com.study.fullstack.content.entity.LessonExerciseEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LessonExerciseJpaRepository extends JpaRepository<LessonExerciseEntity, String> {

    List<LessonExerciseEntity> findByLessonSlugOrderBySortOrderAsc(String lessonSlug);

    List<LessonExerciseEntity> findAllByOrderByLessonSlugAscSortOrderAsc();

    void deleteByLessonSlug(String lessonSlug);
}
