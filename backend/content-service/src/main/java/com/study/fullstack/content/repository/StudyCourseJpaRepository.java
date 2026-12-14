package com.study.fullstack.content.repository;

import com.study.fullstack.content.entity.StudyCourseEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StudyCourseJpaRepository extends JpaRepository<StudyCourseEntity, String> {

    List<StudyCourseEntity> findAllByOrderByOrderIndexAsc();
}
