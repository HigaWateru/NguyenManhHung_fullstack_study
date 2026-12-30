package com.study.fullstack.progress.controller;

import com.study.fullstack.progress.service.ProgressTrackingService;
import com.study.fullstack.progress.service.ProgressTrackingService.FlashcardDto;
import com.study.fullstack.progress.service.ProgressTrackingService.LessonProgressDto;
import com.study.fullstack.progress.service.ProgressTrackingService.SkillRadarSummaryDto;
import com.study.fullstack.progress.service.ProgressTrackingService.StudyNoteDto;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.cloud.context.config.annotation.RefreshScope;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.security.Principal;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users/me")
@RefreshScope
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class ProgressRestController {

    public static final UUID DEFAULT_USER_ID = UUID.fromString("11111111-1111-1111-1111-111111111101");

    private final ProgressTrackingService progressService;

    public ProgressRestController(ProgressTrackingService progressService) {
        this.progressService = progressService;
    }

    @GetMapping("/progress")
    public ResponseEntity<Collection<LessonProgressDto>> getAllProgress(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest request
    ) {
        return ResponseEntity.ok(progressService.getAllProgress(resolveUserId(headerUserId, request)));
    }

    @GetMapping("/progress/skill-radar")
    public ResponseEntity<SkillRadarSummaryDto> getSkillRadar(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest request
    ) {
        return ResponseEntity.ok(progressService.getSkillRadar(resolveUserId(headerUserId, request)));
    }

    @PatchMapping("/progress/lessons/{lessonSlug}")
    public ResponseEntity<LessonProgressDto> updateLessonProgress(
            @PathVariable String lessonSlug,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody UpdateProgressRequest request
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        LessonProgressDto updated = progressService.upsertLessonProgress(
                userId,
                lessonSlug,
                request.status() != null ? request.status() : "COMPLETED",
                request.score() != null ? request.score() : 100,
                request.quizScore()
        );
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/progress/lessons/{lessonSlug}/quiz")
    public ResponseEntity<LessonProgressDto> recordQuizScore(
            @PathVariable String lessonSlug,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody QuizResultRequest request
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        int score = request.score() != null ? request.score() : 100;
        String status = score >= 60 ? "COMPLETED" : "IN_PROGRESS";
        return ResponseEntity.ok(progressService.upsertLessonProgress(userId, lessonSlug, status, score, score));
    }

    /**
     * In-process adapter signature kept for Unified Single-JVM backend compatibility.
     */
    public ResponseEntity<Map<String, Object>> recordFromSandboxFeign(
            String lessonSlug,
            Map<String, Object> payload
    ) {
        return recordFromSandboxFeign(lessonSlug, null, null, payload);
    }

    /**
     * Endpoint called internally by SANDBOX-SERVICE via OpenFeign Client.
     */
    @PostMapping("/progress/lessons/{lessonSlug}/record")
    public ResponseEntity<Map<String, Object>> recordFromSandboxFeign(
            @PathVariable String lessonSlug,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody Map<String, Object> payload
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        String status = String.valueOf(payload.getOrDefault("status", "COMPLETED"));
        int score = payload.get("score") instanceof Number n ? n.intValue() : 100;
        progressService.recordSandboxSubmission(userId, lessonSlug, status, score);
        return ResponseEntity.ok(Map.of(
                "lessonSlug", lessonSlug,
                "status", "RECORDED_IN_PROGRESS_SERVICE",
                "score", score
        ));
    }

    @GetMapping("/notes")
    public ResponseEntity<List<StudyNoteDto>> getNotes(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestParam(required = false) String lessonSlug
    ) {
        return ResponseEntity.ok(progressService.getNotes(resolveUserId(headerUserId, httpRequest), lessonSlug));
    }

    @PostMapping("/notes")
    public ResponseEntity<StudyNoteDto> createNote(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody CreateNoteRequest request
    ) {
        StudyNoteDto note = progressService.createNote(
                resolveUserId(headerUserId, httpRequest),
                request.lessonSlug(),
                request.content()
        );
        return ResponseEntity
                .created(URI.create("/api/v1/users/me/notes/" + note.id()))
                .body(note);
    }

    @PutMapping("/notes/{noteId}")
    public ResponseEntity<StudyNoteDto> updateNote(
            @PathVariable String noteId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody UpdateNoteRequest request
    ) {
        return ResponseEntity.ok(progressService.updateNote(
                resolveUserId(headerUserId, httpRequest),
                noteId,
                request.content()
        ));
    }

    @DeleteMapping("/notes/{noteId}")
    public ResponseEntity<Void> deleteNote(
            @PathVariable String noteId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest
    ) {
        progressService.deleteNote(resolveUserId(headerUserId, httpRequest), noteId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/review-queue")
    public ResponseEntity<List<FlashcardDto>> getReviewQueue(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestParam(defaultValue = "false") boolean dueOnly
    ) {
        return ResponseEntity.ok(progressService.getReviewQueue(resolveUserId(headerUserId, httpRequest), dueOnly));
    }

    @PostMapping("/review-queue")
    public ResponseEntity<FlashcardDto> createFlashcard(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody CreateFlashcardRequest request
    ) {
        FlashcardDto card = progressService.createFlashcard(
                resolveUserId(headerUserId, httpRequest),
                request.lessonSlug(),
                request.frontQuestion(),
                request.backAnswer()
        );
        return ResponseEntity
                .created(URI.create("/api/v1/users/me/review-queue/" + card.id()))
                .body(card);
    }

    @PostMapping("/review-queue/{cardId}/review")
    public ResponseEntity<FlashcardDto> reviewFlashcard(
            @PathVariable String cardId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody ReviewFlashcardRequest request
    ) {
        return ResponseEntity.ok(progressService.reviewFlashcard(
                resolveUserId(headerUserId, httpRequest),
                cardId,
                request.rating(),
                request.quality()
        ));
    }

    private UUID resolveUserId(String headerUserId, HttpServletRequest request) {
        if (headerUserId != null && !headerUserId.isBlank()) {
            try {
                return UUID.fromString(headerUserId.trim());
            } catch (IllegalArgumentException ignored) {
            }
        }
        if (request != null) {
            Principal principal = request.getUserPrincipal();
            if (principal != null && principal.getName() != null && !principal.getName().isBlank()) {
                try {
                    return UUID.fromString(principal.getName().trim());
                } catch (IllegalArgumentException ignored) {
                }
            }
        }
        return DEFAULT_USER_ID;
    }

    public record UpdateProgressRequest(String status, Integer score, Integer quizScore) {}
    public record QuizResultRequest(Integer score) {}
    public record CreateNoteRequest(String lessonSlug, String content) {}
    public record UpdateNoteRequest(String content) {}
    public record CreateFlashcardRequest(String lessonSlug, String frontQuestion, String backAnswer) {}
    public record ReviewFlashcardRequest(String rating, Integer quality) {}
}
