package com.study.fullstack.progress.service;

import com.study.fullstack.common.exception.ResourceNotFoundException;
import com.study.fullstack.progress.entity.FlashcardEntity;
import com.study.fullstack.progress.entity.StudyNoteEntity;
import com.study.fullstack.progress.entity.UserLessonProgressEntity;
import com.study.fullstack.progress.repository.FlashcardJpaRepository;
import com.study.fullstack.progress.repository.StudyNoteJpaRepository;
import com.study.fullstack.progress.repository.UserLessonProgressJpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Persistent progress, Active Recall quiz, Markdown study notes, SM-2 flashcards,
 * and 7-track Skill Radar service strictly scoped per authenticated userId (anti-IDOR).
 */
@Service
public class ProgressTrackingService {

    private static final List<TrackDefinition> KB_TRACKS = List.of(
            new TrackDefinition("1-frontend", "Frontend", "react-core", List.of("javascript-typescript", "react-core")),
            new TrackDefinition("2-backend", "Backend", "spring-boot-microservices", List.of("java-core-deep-dive", "spring-boot-microservices", "spring-data-jpa-hibernate", "kafka-rabbitmq")),
            new TrackDefinition("3-database", "Database", "transactions-isolation-locking", List.of("transactions-isolation-locking", "index-query-optimization")),
            new TrackDefinition("4-system-design", "System Design", "microservices-master-guide", List.of("microservices-master-guide", "monolith-vs-microservices")),
            new TrackDefinition("5-agile-scrum", "Agile", "agile-scrum-framework", List.of("agile-scrum-framework")),
            new TrackDefinition("6-devops", "DevOps", "docker-containerization", List.of("virtual-machine-vm", "docker-containerization", "ci-cd-pipelines", "aws-cloud-deployment")),
            new TrackDefinition("7-ai-integration", "AI Eng", "ai-integration-foundation", List.of("ai-integration-foundation"))
    );

    private static final List<StarterCardTemplate> STARTER_CARDS = List.of(
            new StarterCardTemplate(
                    "spring-boot-microservices",
                    "Cơ chế hoạt động của @RefreshScope trong Spring Cloud là gì?",
                    "@RefreshScope bọc Bean trong CGLIB Dynamic Proxy. Khi gọi POST /actuator/refresh, cache instance bị xóa và khởi tạo lại với cấu hình mới ở lần gọi tiếp theo.",
                    2
            ),
            new StarterCardTemplate(
                    "spring-data-jpa-hibernate",
                    "Lỗi N+1 Query trong JPA là gì và nêu 3 cách giải quyết?",
                    "Truy vấn N thực thể cha phát sinh thêm N câu SELECT lấy thực thể con. Giải quyết bằng: 1. LEFT JOIN FETCH, 2. @EntityGraph, 3. @BatchSize / default_batch_fetch_size.",
                    2
            ),
            new StarterCardTemplate(
                    "react-core",
                    "React Fiber giải quyết vấn đề gì của Stack Reconciler cũ?",
                    "Chuyển từ đệ quy đồng bộ sang cấu trúc Linked List hai chiều, cho phép chia nhỏ việc render để tạm dừng (pause), hủy bỏ hoặc gán độ ưu tiên mà không làm đơ UI.",
                    1
            ),
            new StarterCardTemplate(
                    "transactions-isolation-locking",
                    "Khi nào ưu tiên Pessimistic Lock (SELECT FOR UPDATE) thay vì Optimistic Lock (@Version)?",
                    "Khi tỷ lệ xung đột ghi trên cùng bản ghi rất cao (trừ số dư ví, giữ chỗ cuối cùng) để tránh chi phí retry hàng loạt của Optimistic Locking.",
                    2
            ),
            new StarterCardTemplate(
                    "microservices-master-guide",
                    "Transactional Outbox Pattern giải quyết bài toán gì trong Microservices?",
                    "Giải quyết bài toán Dual-Write (không thể vừa commit DB vừa bắn message Kafka nguyên tử) bằng cách ghi event vào bảng outbox cùng transaction DB của nghiệp vụ chính.",
                    3
            ),
            new StarterCardTemplate(
                    "docker-containerization",
                    "Vì sao đặt COPY build.gradle.kts / pom.xml trước COPY src trong Dockerfile?",
                    "Để tận dụng Docker Layer Cache tải sẵn dependencies ở tầng dưới, tránh tải lại thư viện mỗi khi chỉ thay đổi mã nguồn.",
                    2
            )
    );

    private final UserLessonProgressJpaRepository progressRepo;
    private final StudyNoteJpaRepository noteRepo;
    private final FlashcardJpaRepository flashcardRepo;

    public ProgressTrackingService(
            UserLessonProgressJpaRepository progressRepo,
            StudyNoteJpaRepository noteRepo,
            FlashcardJpaRepository flashcardRepo
    ) {
        this.progressRepo = progressRepo;
        this.noteRepo = noteRepo;
        this.flashcardRepo = flashcardRepo;
    }

    @Transactional(readOnly = true)
    public List<LessonProgressDto> getAllProgress(UUID userId) {
        return progressRepo.findByUserIdOrderByUpdatedAtDesc(userId).stream()
                .map(this::toProgressDto)
                .toList();
    }

    @Transactional
    public LessonProgressDto upsertLessonProgress(
            UUID userId,
            String lessonSlug,
            String status,
            Integer score,
            Integer quizScore
    ) {
        String cleanSlug = normalizeSlug(lessonSlug);
        UserLessonProgressEntity entity = progressRepo.findByUserIdAndLessonSlug(userId, cleanSlug)
                .orElseGet(() -> {
                    UserLessonProgressEntity created = new UserLessonProgressEntity();
                    created.setId("prog-" + UUID.randomUUID().toString().substring(0, 12));
                    created.setUserId(userId);
                    created.setLessonSlug(cleanSlug);
                    created.setStatus("IN_PROGRESS");
                    created.setBestScore(0);
                    return created;
                });

        if (status != null && !status.isBlank()) {
            entity.setStatus(status.trim().toUpperCase(Locale.ROOT));
        }
        if (score != null) {
            int bounded = Math.max(0, Math.min(100, score));
            entity.setBestScore(Math.max(entity.getBestScore(), bounded));
        }
        if (quizScore != null) {
            int boundedQuiz = Math.max(0, Math.min(100, quizScore));
            entity.setQuizScore(entity.getQuizScore() == null
                    ? boundedQuiz
                    : Math.max(entity.getQuizScore(), boundedQuiz));
            if (entity.getBestScore() < boundedQuiz) {
                entity.setBestScore(boundedQuiz);
            }
        }
        entity.setUpdatedAt(Instant.now());
        return toProgressDto(progressRepo.save(entity));
    }

    @Transactional
    public LessonProgressDto recordSandboxSubmission(UUID userId, String lessonSlug, String status, int score) {
        String normalizedStatus = (status == null || status.isBlank()) ? "COMPLETED" : status.trim().toUpperCase(Locale.ROOT);
        UserLessonProgressEntity existing = progressRepo.findByUserIdAndLessonSlug(userId, normalizeSlug(lessonSlug)).orElse(null);
        // Do not downgrade an already COMPLETED lesson back to IN_PROGRESS from a failed lab retry
        String effectiveStatus = (existing != null && "COMPLETED".equalsIgnoreCase(existing.getStatus())
                && !"COMPLETED".equalsIgnoreCase(normalizedStatus))
                ? "COMPLETED"
                : normalizedStatus;
        return upsertLessonProgress(userId, lessonSlug, effectiveStatus, score, null);
    }

    @Transactional(readOnly = true)
    public List<StudyNoteDto> getNotes(UUID userId, String lessonSlug) {
        List<StudyNoteEntity> entities = (lessonSlug != null && !lessonSlug.isBlank())
                ? noteRepo.findByUserIdAndLessonSlugOrderByCreatedAtDesc(userId, normalizeSlug(lessonSlug))
                : noteRepo.findByUserIdOrderByCreatedAtDesc(userId);
        return entities.stream().map(this::toNoteDto).toList();
    }

    @Transactional
    public StudyNoteDto createNote(UUID userId, String lessonSlug, String content) {
        if (content == null || content.trim().isEmpty()) {
            throw new IllegalArgumentException("Nội dung ghi chú không được để trống.");
        }
        StudyNoteEntity entity = new StudyNoteEntity();
        entity.setId("note-" + UUID.randomUUID().toString().substring(0, 12));
        entity.setUserId(userId);
        entity.setLessonSlug(normalizeSlug(lessonSlug));
        entity.setContent(content.trim());
        Instant now = Instant.now();
        entity.setCreatedAt(now);
        entity.setUpdatedAt(now);
        return toNoteDto(noteRepo.save(entity));
    }

    @Transactional
    public StudyNoteDto updateNote(UUID userId, String noteId, String content) {
        if (content == null || content.trim().isEmpty()) {
            throw new IllegalArgumentException("Nội dung ghi chú không được để trống.");
        }
        StudyNoteEntity entity = noteRepo.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("StudyNote", noteId));
        entity.setContent(content.trim());
        entity.setUpdatedAt(Instant.now());
        return toNoteDto(noteRepo.save(entity));
    }

    @Transactional
    public void deleteNote(UUID userId, String noteId) {
        StudyNoteEntity entity = noteRepo.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("StudyNote", noteId));
        noteRepo.delete(entity);
    }

    @Transactional
    public List<FlashcardDto> getReviewQueue(UUID userId, boolean dueOnly) {
        ensureStarterFlashcards(userId);
        LocalDate today = LocalDate.now();
        return flashcardRepo.findByUserIdOrderByNextReviewDateAscIdAsc(userId).stream()
                .filter(card -> !dueOnly || !card.getNextReviewDate().isAfter(today))
                .map(this::toFlashcardDto)
                .toList();
    }

    @Transactional
    public FlashcardDto createFlashcard(UUID userId, String lessonSlug, String frontQuestion, String backAnswer) {
        if (frontQuestion == null || frontQuestion.trim().isEmpty()
                || backAnswer == null || backAnswer.trim().isEmpty()) {
            throw new IllegalArgumentException("Câu hỏi và đáp án flashcard không được để trống.");
        }
        FlashcardEntity entity = new FlashcardEntity();
        entity.setId("fc-" + UUID.randomUUID().toString().substring(0, 12));
        entity.setUserId(userId);
        entity.setLessonSlug(normalizeSlug(lessonSlug));
        entity.setFrontQuestion(frontQuestion.trim());
        entity.setBackAnswer(backAnswer.trim());
        entity.setIntervalDays(1);
        entity.setEasinessFactor(2.5);
        entity.setRepetitions(0);
        entity.setNextReviewDate(LocalDate.now().plusDays(1));
        return toFlashcardDto(flashcardRepo.save(entity));
    }

    @Transactional
    public FlashcardDto reviewFlashcard(UUID userId, String cardId, String rating, Integer qualityOverride) {
        ensureStarterFlashcards(userId);
        FlashcardEntity entity = flashcardRepo.findByIdAndUserId(cardId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Flashcard", cardId));

        Sm2SpacedRepetitionCalculator.Sm2Result next = Sm2SpacedRepetitionCalculator.computeNext(
                entity.getEasinessFactor(),
                entity.getRepetitions(),
                entity.getIntervalDays(),
                rating,
                qualityOverride,
                LocalDate.now()
        );
        entity.setEasinessFactor(next.easinessFactor());
        entity.setRepetitions(next.repetitions());
        entity.setIntervalDays(next.intervalDays());
        entity.setNextReviewDate(next.nextReviewDate());
        entity.setLastReviewedAt(Instant.now());
        return toFlashcardDto(flashcardRepo.save(entity));
    }

    @Transactional
    public SkillRadarSummaryDto getSkillRadar(UUID userId) {
        ensureStarterFlashcards(userId);
        List<UserLessonProgressEntity> progressRows = progressRepo.findByUserIdOrderByUpdatedAtDesc(userId);
        Map<String, UserLessonProgressEntity> bySlug = new HashMap<>();
        int passedExercisesCount = 0;
        for (UserLessonProgressEntity row : progressRows) {
            bySlug.put(row.getLessonSlug(), row);
            if ("COMPLETED".equalsIgnoreCase(row.getStatus()) || row.getBestScore() >= 80) {
                passedExercisesCount++;
            }
        }

        List<FlashcardEntity> allCards = flashcardRepo.findByUserIdOrderByNextReviewDateAscIdAsc(userId);
        LocalDate today = LocalDate.now();
        int dueFlashcards = (int) allCards.stream()
                .filter(c -> !c.getNextReviewDate().isAfter(today))
                .count();

        int totalCompletedLessons = 0;
        int totalLessonsAcrossTracks = 0;
        List<SkillRadarTrackDto> tracks = new ArrayList<>();

        for (TrackDefinition def : KB_TRACKS) {
            int completedInTrack = 0;
            int scoreSum = 0;
            int scoredCount = 0;

            for (String slug : def.lessonSlugs()) {
                UserLessonProgressEntity p = bySlug.get(slug);
                if (p != null) {
                    if ("COMPLETED".equalsIgnoreCase(p.getStatus())) {
                        completedInTrack++;
                    }
                    if (p.getBestScore() > 0) {
                        scoreSum += p.getBestScore();
                        scoredCount++;
                    }
                }
            }

            int totalInTrack = def.lessonSlugs().size();
            totalCompletedLessons += completedInTrack;
            totalLessonsAcrossTracks += totalInTrack;

            double completionRatio = totalInTrack > 0 ? (completedInTrack * 100.0) / totalInTrack : 0.0;
            double avgScore = scoredCount > 0 ? (scoreSum * 1.0) / scoredCount : 0.0;
            int mastery = scoredCount > 0
                    ? (int) Math.round(completionRatio * 0.55 + avgScore * 0.45)
                    : (int) Math.round(completionRatio);

            tracks.add(new SkillRadarTrackDto(
                    def.slug(),
                    def.label(),
                    Math.max(0, Math.min(100, mastery)),
                    completedInTrack,
                    totalInTrack,
                    (int) Math.round(avgScore),
                    def.primaryLessonSlug()
            ));
        }

        return new SkillRadarSummaryDto(
                totalCompletedLessons,
                totalLessonsAcrossTracks,
                passedExercisesCount,
                dueFlashcards,
                allCards.size(),
                tracks
        );
    }

    private void ensureStarterFlashcards(UUID userId) {
        if (flashcardRepo.countByUserId(userId) > 0) {
            return;
        }
        LocalDate today = LocalDate.now();
        List<FlashcardEntity> seeded = new ArrayList<>();
        String userTag = userId.toString().substring(0, 8);
        for (int i = 0; i < STARTER_CARDS.size(); i++) {
            StarterCardTemplate tpl = STARTER_CARDS.get(i);
            FlashcardEntity entity = new FlashcardEntity();
            entity.setId("fc-" + userTag + "-" + (i + 1));
            entity.setUserId(userId);
            entity.setLessonSlug(tpl.lessonSlug());
            entity.setFrontQuestion(tpl.frontQuestion());
            entity.setBackAnswer(tpl.backAnswer());
            entity.setIntervalDays(tpl.initialIntervalDays());
            entity.setEasinessFactor(2.5);
            entity.setRepetitions(0);
            entity.setNextReviewDate(today);
            seeded.add(entity);
        }
        flashcardRepo.saveAll(seeded);
    }

    private LessonProgressDto toProgressDto(UserLessonProgressEntity entity) {
        return new LessonProgressDto(
                entity.getLessonSlug(),
                entity.getStatus(),
                entity.getBestScore(),
                entity.getQuizScore(),
                entity.getUpdatedAt()
        );
    }

    private StudyNoteDto toNoteDto(StudyNoteEntity entity) {
        return new StudyNoteDto(
                entity.getId(),
                entity.getLessonSlug(),
                entity.getContent(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }

    private FlashcardDto toFlashcardDto(FlashcardEntity entity) {
        return new FlashcardDto(
                entity.getId(),
                entity.getLessonSlug(),
                entity.getFrontQuestion(),
                entity.getBackAnswer(),
                entity.getNextReviewDate().toString(),
                entity.getIntervalDays(),
                entity.getEasinessFactor(),
                entity.getRepetitions(),
                entity.getLastReviewedAt()
        );
    }

    private static String normalizeSlug(String slug) {
        if (slug == null || slug.isBlank()) {
            return "spring-boot-microservices";
        }
        return slug.trim().toLowerCase(Locale.ROOT);
    }

    private record TrackDefinition(String slug, String label, String primaryLessonSlug, List<String> lessonSlugs) {}

    private record StarterCardTemplate(String lessonSlug, String frontQuestion, String backAnswer, int initialIntervalDays) {}

    public record LessonProgressDto(String lessonSlug, String status, int score, Integer quizScore, Instant updatedAt) {}

    public record StudyNoteDto(String id, String lessonSlug, String content, Instant createdAt, Instant updatedAt) {}

    public record FlashcardDto(
            String id,
            String lessonSlug,
            String frontQuestion,
            String backAnswer,
            String nextReviewDate,
            int intervalDays,
            double easinessFactor,
            int repetitions,
            Instant lastReviewedAt
    ) {}

    public record SkillRadarTrackDto(
            String slug,
            String label,
            int mastery,
            int completedLessons,
            int totalLessons,
            int averageScore,
            String lessonSlug
    ) {}

    public record SkillRadarSummaryDto(
            int completedLessons,
            int totalLessons,
            int passedExercisesCount,
            int dueFlashcardsCount,
            int totalFlashcardsCount,
            List<SkillRadarTrackDto> tracks
    ) {}
}
