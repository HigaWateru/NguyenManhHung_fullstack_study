package com.study.fullstack.progress.controller;

import org.springframework.cloud.context.config.annotation.RefreshScope;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/v1/users/me")
@RefreshScope
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class ProgressRestController {

    private final Map<String, LessonProgressDto> progressMap = new ConcurrentHashMap<>();
    private final Map<String, List<StudyNoteDto>> notesByLesson = new ConcurrentHashMap<>();
    private final List<FlashcardDto> flashcards = Collections.synchronizedList(new ArrayList<>(List.of(
            new FlashcardDto(
                    "fc-1",
                    "spring-boot-microservices",
                    "Cơ chế hoạt động của @RefreshScope trong Spring Cloud là gì?",
                    "@RefreshScope bọc Bean trong CGLIB Dynamic Proxy. Khi gọi POST /actuator/refresh, cache instance bị xóa và khởi tạo lại với cấu hình mới ở lần gọi tiếp theo.",
                    LocalDate.now().toString(),
                    2
            ),
            new FlashcardDto(
                    "fc-2",
                    "spring-data-jpa-hibernate",
                    "Lỗi N+1 Query trong JPA là gì và nêu 3 cách giải quyết?",
                    "Truy vấn N thực thể cha phát sinh thêm N câu SELECT lấy thực thể con. Giải quyết bằng: 1. JOIN FETCH, 2. @EntityGraph, 3. @BatchSize / default_batch_fetch_size.",
                    LocalDate.now().toString(),
                    2
            ),
            new FlashcardDto(
                    "fc-3",
                    "react-core",
                    "React Fiber giải quyết vấn đề gì của Stack Reconciler cũ?",
                    "Chuyển từ đệ quy đồng bộ sang cấu trúc Linked List hai chiều, cho phép chia nhỏ việc render để tạm dừng (pause), hủy bỏ hoặc gán độ ưu tiên mà không làm đơ UI.",
                    LocalDate.now().toString(),
                    1
            ),
            new FlashcardDto(
                    "fc-4",
                    "microservices-master-guide",
                    "Transactional Outbox Pattern giải quyết bài toán gì trong Microservices?",
                    "Giải quyết bài toán Dual-Write (không thể vừa commit DB vừa bắn message Kafka nguyên tử) bằng cách ghi event vào bảng outbox cùng transaction DB của nghiệp vụ chính.",
                    LocalDate.now().toString(),
                    3
            )
    )));

    @GetMapping("/progress")
    public ResponseEntity<Collection<LessonProgressDto>> getAllProgress() {
        return ResponseEntity.ok(progressMap.values());
    }

    @PatchMapping("/progress/lessons/{lessonSlug}")
    public ResponseEntity<LessonProgressDto> updateLessonProgress(
            @PathVariable String lessonSlug,
            @RequestBody UpdateProgressRequest request
    ) {
        LessonProgressDto updated = new LessonProgressDto(
                lessonSlug,
                request.status() != null ? request.status() : "COMPLETED",
                request.score() != null ? request.score() : 100,
                Instant.now()
        );
        progressMap.put(lessonSlug, updated);
        return ResponseEntity.ok(updated);
    }

    /**
     * Endpoint được gọi nội bộ từ SANDBOX-SERVICE thông qua OpenFeign Client.
     */
    @PostMapping("/progress/lessons/{lessonSlug}/record")
    public ResponseEntity<Map<String, Object>> recordFromSandboxFeign(
            @PathVariable String lessonSlug,
            @RequestBody Map<String, Object> payload
    ) {
        String status = String.valueOf(payload.getOrDefault("status", "COMPLETED"));
        int score = payload.get("score") instanceof Number n ? n.intValue() : 100;
        progressMap.put(lessonSlug, new LessonProgressDto(lessonSlug, status, score, Instant.now()));
        return ResponseEntity.ok(Map.of(
                "lessonSlug", lessonSlug,
                "status", "RECORDED_IN_PROGRESS_SERVICE",
                "score", score
        ));
    }

    @GetMapping("/notes")
    public ResponseEntity<List<StudyNoteDto>> getNotes(@RequestParam(required = false) String lessonSlug) {
        if (lessonSlug != null && !lessonSlug.isBlank()) {
            return ResponseEntity.ok(notesByLesson.getOrDefault(lessonSlug, List.of()));
        }
        return ResponseEntity.ok(notesByLesson.values().stream().flatMap(List::stream).toList());
    }

    @PostMapping("/notes")
    public ResponseEntity<StudyNoteDto> createNote(@RequestBody CreateNoteRequest request) {
        StudyNoteDto note = new StudyNoteDto(
                "note-" + UUID.randomUUID().toString().substring(0, 8),
                request.lessonSlug(),
                request.content(),
                Instant.now()
        );
        notesByLesson.computeIfAbsent(request.lessonSlug(), k -> new ArrayList<>()).add(note);
        return ResponseEntity
                .created(URI.create("/api/v1/users/me/notes/" + note.id()))
                .body(note);
    }

    @GetMapping("/review-queue")
    public ResponseEntity<List<FlashcardDto>> getReviewQueue() {
        return ResponseEntity.ok(flashcards);
    }

    @PostMapping("/review-queue")
    public ResponseEntity<FlashcardDto> createFlashcard(@RequestBody CreateFlashcardRequest request) {
        FlashcardDto card = new FlashcardDto(
                "fc-" + UUID.randomUUID().toString().substring(0, 8),
                request.lessonSlug(),
                request.frontQuestion(),
                request.backAnswer(),
                LocalDate.now().plusDays(1).toString(),
                1
        );
        flashcards.add(card);
        return ResponseEntity
                .created(URI.create("/api/v1/users/me/review-queue/" + card.id()))
                .body(card);
    }

    public record UpdateProgressRequest(String status, Integer score) {}
    public record LessonProgressDto(String lessonSlug, String status, int score, Instant updatedAt) {}
    public record CreateNoteRequest(String lessonSlug, String content) {}
    public record StudyNoteDto(String id, String lessonSlug, String content, Instant createdAt) {}
    public record CreateFlashcardRequest(String lessonSlug, String frontQuestion, String backAnswer) {}
    public record FlashcardDto(String id, String lessonSlug, String frontQuestion, String backAnswer, String nextReviewDate, int intervalDays) {}
}
