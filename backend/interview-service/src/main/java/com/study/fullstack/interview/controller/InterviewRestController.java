package com.study.fullstack.interview.controller;

import com.study.fullstack.interview.model.InterviewModels.*;
import com.study.fullstack.interview.service.InterviewOrchestrationService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.net.URI;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@RestController
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class InterviewRestController {

    public static final UUID DEFAULT_USER_ID = UUID.fromString("11111111-1111-1111-1111-111111111101");

    private final InterviewOrchestrationService orchestrationService;

    public InterviewRestController(InterviewOrchestrationService orchestrationService) {
        this.orchestrationService = orchestrationService;
    }

    @PostMapping("/api/v1/interviews/sessions")
    public ResponseEntity<InterviewSessionDto> startSession(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody StartInterviewRequest request
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        InterviewSessionDto created = orchestrationService.startSession(userId, request);
        return ResponseEntity
                .created(URI.create("/api/v1/interviews/sessions/" + created.sessionId()))
                .body(created);
    }

    @GetMapping("/api/v1/interviews/sessions")
    public ResponseEntity<List<InterviewHistorySummaryDto>> listSessions(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.listHistory(userId));
    }

    @GetMapping("/api/v1/interviews/sessions/{sessionId}")
    public ResponseEntity<InterviewSessionDto> getSession(
            @PathVariable String sessionId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.getSession(userId, sessionId));
    }

    @PostMapping("/api/v1/interviews/sessions/{sessionId}/messages")
    public ResponseEntity<InterviewTurnResponse> sendMessage(
            @PathVariable String sessionId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody SendMessageRequest request
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.sendMessage(userId, sessionId, request));
    }

    @PostMapping(value = "/api/v1/interviews/sessions/{sessionId}/messages/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamMessage(
            @PathVariable String sessionId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody SendMessageRequest request
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return orchestrationService.streamMessage(userId, sessionId, request);
    }

    @PostMapping("/api/v1/interviews/sessions/{sessionId}/advance-phase")
    public ResponseEntity<InterviewTurnResponse> advancePhase(
            @PathVariable String sessionId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.advancePhase(userId, sessionId));
    }

    @PostMapping("/api/v1/interviews/sessions/{sessionId}/hint")
    public ResponseEntity<InterviewTurnResponse> requestHint(
            @PathVariable String sessionId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.requestHint(userId, sessionId));
    }

    @PostMapping("/api/v1/interviews/sessions/{sessionId}/tools/review-code")
    public ResponseEntity<InterviewTurnResponse> reviewIdeCode(
            @PathVariable String sessionId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody ReviewCodeToolRequest request
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.reviewIdeCode(userId, sessionId, request));
    }

    @PostMapping("/api/v1/interviews/sessions/{sessionId}/finish")
    public ResponseEntity<InterviewScorecardDto> finishSession(
            @PathVariable String sessionId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest,
            @RequestBody(required = false) FinishInterviewRequest request
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.finishSession(userId, sessionId, request));
    }

    @PostMapping("/api/v1/interviews/sessions/{sessionId}/flashcards/sync")
    public ResponseEntity<FlashcardSyncResponseDto> syncSessionFlashcards(
            @PathVariable String sessionId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            HttpServletRequest httpRequest
    ) {
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.syncSessionFlashcards(userId, sessionId));
    }

    @GetMapping("/api/v1/interviews/voice/status")
    public ResponseEntity<LocalAiStatusDto> getLocalAiStatus() {
        return ResponseEntity.ok(orchestrationService.getLocalAiStatus());
    }

    @PostMapping(value = "/api/v1/interviews/voice/stt", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> transcribeVoice(
            @RequestParam("audio") MultipartFile audio,
            @RequestParam(value = "language", required = false, defaultValue = "vi") String language,
            HttpServletRequest httpRequest
    ) {
        if (audio == null || audio.isEmpty()) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "Tệp âm thanh ghi âm trống hoặc không hợp lệ."
            );
            problem.setTitle("Bad Request");
            problem.setInstance(URI.create(httpRequest.getRequestURI()));
            problem.setProperty("timestamp", Instant.now().toString());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                    .body(problem);
        }
        try {
            Optional<VoiceSttResponseDto> result = orchestrationService.transcribeVoice(
                    audio.getBytes(),
                    audio.getOriginalFilename(),
                    audio.getContentType(),
                    language
            );
            if (result.isEmpty()) {
                ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Faster-Whisper STT cục bộ chưa sẵn sàng. Hãy khởi chạy docker compose --profile ai-local up -d hoặc dùng chế độ nhận diện trình duyệt."
                );
                problem.setTitle("Service Unavailable");
                problem.setInstance(URI.create(httpRequest.getRequestURI()));
                problem.setProperty("errorCode", "whisper_stt_offline");
                problem.setProperty("timestamp", Instant.now().toString());
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                        .body(problem);
            }
            return ResponseEntity.ok(result.get());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể xử lý tệp âm thanh.");
        }
    }

    @PostMapping("/api/v1/interviews/voice/tts")
    public ResponseEntity<byte[]> synthesizeVoice(@RequestBody VoiceTtsRequest request) {
        Optional<com.study.fullstack.interview.service.InterviewLlmGateway.VoiceAudioPayload> audio =
                orchestrationService.synthesizeVoice(request);
        if (audio.isEmpty()) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok()
                .contentType(MediaType.valueOf(audio.get().contentType()))
                .header("X-TTS-Engine", audio.get().engine())
                .body(audio.get().bytes());
    }

    @GetMapping("/api/v1/users/me/career-fit")
    public ResponseEntity<?> getMyCareerReadiness(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @RequestHeader(value = "X-User-Roles", required = false) String headerRoles,
            HttpServletRequest httpRequest
    ) {
        if (isRecruiterOnly(headerRoles)) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.FORBIDDEN,
                    "Đánh giá Level và độ phù hợp công ty là dữ liệu riêng tư (OWNER_ONLY), không mở cho vai trò Nhà tuyển dụng."
            );
            problem.setTitle("Forbidden");
            problem.setType(URI.create("https://api.fullstack-study.local/errors/owner-only"));
            problem.setInstance(URI.create(httpRequest.getRequestURI()));
            problem.setProperty("timestamp", Instant.now().toString());
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                    .body(problem);
        }
        UUID userId = resolveUserId(headerUserId, httpRequest);
        return ResponseEntity.ok(orchestrationService.getCareerReadiness(userId));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ProblemDetail> handleStatus(ResponseStatusException ex, HttpServletRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getStatusCode(), ex.getReason());
        problem.setTitle(ex.getStatusCode().toString());
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty("timestamp", Instant.now().toString());
        return ResponseEntity.status(ex.getStatusCode())
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problem);
    }

    private boolean isRecruiterOnly(String headerRoles) {
        if (headerRoles == null || headerRoles.isBlank()) {
            return false;
        }
        String upper = headerRoles.toUpperCase(Locale.ROOT);
        boolean hasRecruiter = upper.contains("RECRUITER");
        boolean hasLearnerOrAdmin = upper.contains("LEARNER") || upper.contains("ADMIN");
        return hasRecruiter && !hasLearnerOrAdmin;
    }

    private UUID resolveUserId(String headerUserId, HttpServletRequest request) {
        if (headerUserId != null && !headerUserId.isBlank()) {
            try {
                return UUID.fromString(headerUserId.trim());
            } catch (IllegalArgumentException ignored) {
                // fall through
            }
        }
        Principal principal = request.getUserPrincipal();
        if (principal != null && principal.getName() != null && !principal.getName().isBlank()) {
            try {
                return UUID.fromString(principal.getName().trim());
            } catch (IllegalArgumentException ignored) {
                // fall through
            }
        }
        return DEFAULT_USER_ID;
    }
}
