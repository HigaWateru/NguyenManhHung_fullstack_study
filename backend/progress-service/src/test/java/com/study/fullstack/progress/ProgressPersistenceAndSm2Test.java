package com.study.fullstack.progress;

import com.study.fullstack.common.exception.ResourceNotFoundException;
import com.study.fullstack.progress.entity.FlashcardEntity;
import com.study.fullstack.progress.entity.StudyNoteEntity;
import com.study.fullstack.progress.entity.UserLessonProgressEntity;
import com.study.fullstack.progress.repository.FlashcardJpaRepository;
import com.study.fullstack.progress.repository.StudyNoteJpaRepository;
import com.study.fullstack.progress.repository.UserLessonProgressJpaRepository;
import com.study.fullstack.progress.service.ProgressTrackingService;
import com.study.fullstack.progress.service.ProgressTrackingService.FlashcardDto;
import com.study.fullstack.progress.service.ProgressTrackingService.SkillRadarSummaryDto;
import com.study.fullstack.progress.service.ProgressTrackingService.StudyNoteDto;
import com.study.fullstack.progress.service.Sm2SpacedRepetitionCalculator;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.TestPropertySource;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:progress_jpa_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;INIT=CREATE SCHEMA IF NOT EXISTS progress",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.properties.hibernate.default_schema=progress",
        "spring.cloud.config.enabled=false",
        "eureka.client.enabled=false"
})
class ProgressPersistenceAndSm2Test {

    @TestConfiguration
    static class LocalServiceConfig {
        @Bean
        ProgressTrackingService progressTrackingService(
                UserLessonProgressJpaRepository progressRepo,
                StudyNoteJpaRepository noteRepo,
                FlashcardJpaRepository flashcardRepo
        ) {
            return new ProgressTrackingService(progressRepo, noteRepo, flashcardRepo);
        }
    }

    @Autowired
    private ProgressTrackingService progressService;

    @Test
    void computesSm2IntervalsAndClampsEasinessFactor() {
        LocalDate today = LocalDate.of(2026, 12, 30);

        var firstGood = Sm2SpacedRepetitionCalculator.computeNext(2.5, 0, 1, "good", null, today);
        assertThat(firstGood.repetitions()).isEqualTo(1);
        assertThat(firstGood.intervalDays()).isEqualTo(1);
        assertThat(firstGood.nextReviewDate()).isEqualTo(today.plusDays(1));

        var secondGood = Sm2SpacedRepetitionCalculator.computeNext(
                firstGood.easinessFactor(), firstGood.repetitions(), firstGood.intervalDays(), "good", null, today
        );
        assertThat(secondGood.repetitions()).isEqualTo(2);
        assertThat(secondGood.intervalDays()).isEqualTo(6);

        var easyBoost = Sm2SpacedRepetitionCalculator.computeNext(
                secondGood.easinessFactor(), secondGood.repetitions(), secondGood.intervalDays(), "easy", null, today
        );
        assertThat(easyBoost.intervalDays()).isGreaterThan(secondGood.intervalDays());
        assertThat(easyBoost.easinessFactor()).isGreaterThan(2.5);

        var forgotReset = Sm2SpacedRepetitionCalculator.computeNext(1.32, 4, 20, "again", null, today);
        assertThat(forgotReset.repetitions()).isZero();
        assertThat(forgotReset.intervalDays()).isEqualTo(1);
        assertThat(forgotReset.easinessFactor()).isGreaterThanOrEqualTo(1.3);
    }

    @Test
    void isolatesNotesProgressAndFlashcardsPerUserAndBuildsSkillRadar() {
        UUID userA = UUID.fromString("11111111-1111-1111-1111-1111111111aa");
        UUID userB = UUID.fromString("22222222-2222-2222-2222-2222222222bb");

        // User A creates a note and completes two lessons
        StudyNoteDto noteA = progressService.createNote(userA, "react-core", "Ghi chú Fiber của User A");
        progressService.upsertLessonProgress(userA, "react-core", "COMPLETED", 92, 95);
        progressService.upsertLessonProgress(userA, "spring-boot-microservices", "COMPLETED", 88, 90);
        // Failed sandbox retry must NOT downgrade COMPLETED back to IN_PROGRESS
        progressService.recordSandboxSubmission(userA, "spring-boot-microservices", "IN_PROGRESS", 40);

        // User B must NOT see or mutate User A's note or progress
        assertThat(progressService.getNotes(userB, "react-core")).isEmpty();
        assertThat(progressService.getAllProgress(userB)).isEmpty();
        assertThatThrownBy(() -> progressService.deleteNote(userB, noteA.id()))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> progressService.updateNote(userB, noteA.id(), "hack"))
                .isInstanceOf(ResourceNotFoundException.class);

        // User A updates and deletes own note
        StudyNoteDto updatedA = progressService.updateNote(userA, noteA.id(), "Đã cập nhật Fiber note");
        assertThat(updatedA.content()).isEqualTo("Đã cập nhật Fiber note");
        progressService.deleteNote(userA, noteA.id());
        assertThat(progressService.getNotes(userA, "react-core")).isEmpty();

        // Review queue auto-seeds starter flashcards per user and persists SM-2 review
        List<FlashcardDto> queueA = progressService.getReviewQueue(userA, false);
        assertThat(queueA).hasSize(6);
        FlashcardDto reviewed = progressService.reviewFlashcard(userA, queueA.get(0).id(), "easy", null);
        assertThat(reviewed.intervalDays()).isEqualTo(4);
        assertThat(reviewed.repetitions()).isEqualTo(1);
        assertThat(reviewed.lastReviewedAt()).isNotNull();

        // Anti-IDOR on flashcards
        assertThatThrownBy(() -> progressService.reviewFlashcard(userB, queueA.get(0).id(), "good", null))
                .isInstanceOf(ResourceNotFoundException.class);

        // Skill Radar reflects real persisted DB records for 7 tracks
        SkillRadarSummaryDto radarA = progressService.getSkillRadar(userA);
        assertThat(radarA.tracks()).hasSize(7);
        assertThat(radarA.completedLessons()).isEqualTo(2);
        assertThat(radarA.passedExercisesCount()).isEqualTo(2);
        assertThat(radarA.dueFlashcardsCount()).isEqualTo(5);

        SkillRadarSummaryDto radarB = progressService.getSkillRadar(userB);
        assertThat(radarB.completedLessons()).isZero();
        assertThat(radarB.dueFlashcardsCount()).isEqualTo(6);
    }
}
