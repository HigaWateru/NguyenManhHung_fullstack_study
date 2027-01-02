package com.study.fullstack.interview.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.interview.client.KnowledgeRagClient;
import com.study.fullstack.interview.client.ProgressRadarClient;
import com.study.fullstack.interview.client.SandboxToolClient;
import com.study.fullstack.interview.config.InterviewAiProperties;
import com.study.fullstack.interview.entity.InterviewMessageEntity;
import com.study.fullstack.interview.entity.InterviewSessionEntity;
import com.study.fullstack.interview.model.InterviewModels.*;
import com.study.fullstack.interview.repository.InterviewMessageJpaRepository;
import com.study.fullstack.interview.repository.InterviewSessionJpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.CompletableFuture;

@Service
public class InterviewOrchestrationService {

    public static final List<String> NATURAL_PHASES = List.of(
            "GREETING_INTRO",
            "CAREER_GOALS",
            "CORE_TECHNICAL",
            "LIVE_CODING_DESIGN",
            "CANDIDATE_QA",
            "WRAP_UP_SCORECARD"
    );

    private static final DateTimeFormatter DATE_LABEL_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy")
            .withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    private final InterviewSessionJpaRepository sessionRepository;
    private final InterviewMessageJpaRepository messageRepository;
    private final InterviewLlmGateway llmGateway;
    private final CareerFitAssessmentEngine careerFitEngine;
    private final KnowledgeRagClient knowledgeRagClient;
    private final SandboxToolClient sandboxToolClient;
    private final ProgressRadarClient progressRadarClient;
    private final InterviewAiProperties aiProperties;
    private final ObjectMapper objectMapper;

    public InterviewOrchestrationService(
            InterviewSessionJpaRepository sessionRepository,
            InterviewMessageJpaRepository messageRepository,
            InterviewLlmGateway llmGateway,
            CareerFitAssessmentEngine careerFitEngine,
            KnowledgeRagClient knowledgeRagClient,
            SandboxToolClient sandboxToolClient,
            ProgressRadarClient progressRadarClient,
            InterviewAiProperties aiProperties,
            ObjectMapper objectMapper
    ) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.llmGateway = llmGateway;
        this.careerFitEngine = careerFitEngine;
        this.knowledgeRagClient = knowledgeRagClient;
        this.sandboxToolClient = sandboxToolClient;
        this.progressRadarClient = progressRadarClient;
        this.aiProperties = aiProperties;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public InterviewSessionDto startSession(UUID userId, StartInterviewRequest req) {
        String trackSlug = normalizeOrDefault(req.trackSlug(), "2-backend");
        String targetRole = normalizeOrDefault(req.targetRole(), "Fullstack Engineer");
        String targetLevel = normalizeOrDefault(req.targetLevel(), "Middle");
        String mode = normalizeOrDefault(req.mode(), "MIXED_FULL_LOOP");
        String commMode = "VOICE".equalsIgnoreCase(req.communicationMode()) ? "VOICE" : "TYPING";
        String lang = "en".equalsIgnoreCase(req.interviewLanguage()) ? "en" : "vi";
        String persona = "TECH_LEAD_MALE".equalsIgnoreCase(req.interviewerPersona()) ? "TECH_LEAD_MALE" : "RECRUITER_FEMALE";
        String progLang = normalizeOrDefault(req.programmingLanguage(), "java");
        String title = normalizeOrDefault(req.title(), "Phỏng vấn " + targetRole + " (" + targetLevel + ")");

        InterviewSessionEntity session = new InterviewSessionEntity();
        session.setId(UUID.randomUUID());
        session.setUserId(userId);
        session.setTitle(title);
        session.setTrackSlug(trackSlug);
        session.setTargetRole(targetRole);
        session.setTargetLevel(targetLevel);
        session.setMode(mode);
        session.setCommunicationMode(commMode);
        session.setInterviewLanguage(lang);
        session.setInterviewerPersona(persona);
        session.setProgrammingLanguage(progLang);
        session.setBankId(req.bankId());
        session.setBankVisibility(req.bankVisibility());
        session.setSandboxId(req.sandboxId());
        session.setCurrentPhase(req.bankId() != null && req.initialQuestion() != null && !req.initialQuestion().isBlank()
                ? "CORE_TECHNICAL"
                : "GREETING_INTRO");
        session.setDifficultyLevel(initialDifficulty(targetLevel));
        session.setToolStepsUsed(0);
        session.setTokensUsed(0);
        session.setTabSwitchCount(0);
        session.setStatus("ACTIVE");
        session.setIntegritySignals("{}");
        session.setStartedAt(Instant.now());
        sessionRepository.save(session);

        InterviewLlmGateway.LlmGenerationResult opening;
        if (req.bankId() != null && req.initialQuestion() != null && !req.initialQuestion().isBlank()) {
            opening = new InterviewLlmGateway.LlmGenerationResult(
                    req.initialQuestion(),
                    "QUESTION_BANK_PROMPT",
                    Math.max(15, req.initialQuestion().length() / 4),
                    req.lessonSlug(),
                    req.citationLabel()
            );
        } else {
            opening = llmGateway.buildOpeningGreeting(persona, lang, targetRole, targetLevel, mode, trackSlug);
        }

        InterviewMessageEntity msg = saveMessage(
                session.getId(), 1, "assistant", session.getCurrentPhase(),
                commMode, opening.content(), opening.citationSlug(), opening.citationLabel()
        );
        session.setTokensUsed(opening.estimatedTokens());
        sessionRepository.save(session);

        return toSessionDto(session, List.of(toMessageDto(msg)), null);
    }

    @Transactional(readOnly = true)
    public InterviewSessionDto getSession(UUID userId, String sessionIdRaw) {
        InterviewSessionEntity session = requireOwnedSession(userId, sessionIdRaw);
        List<InterviewMessageDto> messages = messageRepository.findBySessionIdOrderByTurnOrderAsc(session.getId())
                .stream().map(this::toMessageDto).toList();
        InterviewScorecardDto savedScorecard = "COMPLETED".equalsIgnoreCase(session.getStatus())
                ? careerFitEngine.loadSavedScorecard(session.getId())
                : null;
        return toSessionDto(session, messages, savedScorecard);
    }

    @Transactional(readOnly = true)
    public List<InterviewHistorySummaryDto> listHistory(UUID userId) {
        List<InterviewSessionEntity> sessions = sessionRepository.findByUserIdOrderByStartedAtDesc(userId);
        List<InterviewHistorySummaryDto> out = new ArrayList<>();
        for (InterviewSessionEntity s : sessions) {
            if (!"COMPLETED".equalsIgnoreCase(s.getStatus())) {
                continue;
            }
            out.add(new InterviewHistorySummaryDto(
                    s.getId().toString(),
                    s.getTitle(),
                    s.getMode(),
                    s.getCommunicationMode(),
                    s.getTargetLevel(),
                    s.getOverallScore() != null ? s.getOverallScore() : 0,
                    s.getRecommendation() != null ? s.getRecommendation() : "Lean Hire",
                    s.getOverallScore() != null && s.getOverallScore() >= 86 ? "Senior"
                            : s.getOverallScore() != null && s.getOverallScore() >= 73 ? "Middle"
                            : s.getOverallScore() != null && s.getOverallScore() >= 58 ? "Junior" : "Fresher",
                    DATE_LABEL_FMT.format(s.getFinishedAt() != null ? s.getFinishedAt() : s.getStartedAt()),
                    s.getStatus()
            ));
        }
        return out;
    }

    @Transactional
    public InterviewTurnResponse sendMessage(UUID userId, String sessionIdRaw, SendMessageRequest req) {
        InterviewSessionEntity session = requireOwnedSession(userId, sessionIdRaw);
        ensureActive(session);

        if (session.getTokensUsed() >= aiProperties.getMaxTokensPerSession()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Phiên phỏng vấn đã đạt giới hạn token (" + aiProperties.getMaxTokensPerSession() + "). Vui lòng kết thúc để xem bảng điểm.");
        }

        String text = req.content() == null ? "" : req.content().trim();
        if (text.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nội dung câu trả lời không được để trống.");
        }

        if (req.tabSwitchCount() != null && req.tabSwitchCount() > session.getTabSwitchCount()) {
            session.setTabSwitchCount(req.tabSwitchCount());
        }

        List<InterviewMessageEntity> history = messageRepository.findBySessionIdOrderByTurnOrderAsc(session.getId());
        int nextOrder = history.size() + 1;
        String channel = "VOICE".equalsIgnoreCase(req.inputChannel()) ? "VOICE" : "TYPING";

        saveMessage(session.getId(), nextOrder, "user", session.getCurrentPhase(), channel, text, null, null);

        // Adaptive difficulty & natural phase progression
        int nextDifficulty = session.getDifficultyLevel();
        if ("CORE_TECHNICAL".equals(session.getCurrentPhase()) || "LIVE_CODING_DESIGN".equals(session.getCurrentPhase())) {
            if (text.length() >= 140 && nextDifficulty < 5) {
                nextDifficulty++;
            } else if (text.length() < 35 && nextDifficulty > 1) {
                nextDifficulty--;
            }
        }
        session.setDifficultyLevel(nextDifficulty);

        long userTurnsInCurrentPhase = history.stream()
                .filter(m -> "user".equals(m.getRole()) && session.getCurrentPhase().equals(m.getPhase()))
                .count() + 1;

        String nextPhase = determineNextPhase(session.getCurrentPhase(), userTurnsInCurrentPhase);
        session.setCurrentPhase(nextPhase);

        long phaseTurnCountAfterMove = history.stream()
                .filter(m -> "assistant".equals(m.getRole()) && nextPhase.equals(m.getPhase()))
                .count() + 1;

        List<RagChunkResult> ragChunks = knowledgeRagClient.searchContext(
                text + " " + session.getTrackSlug(), session.getTrackSlug(), 2
        );

        InterviewLlmGateway.LlmGenerationResult reply = llmGateway.generateReply(
                nextPhase,
                session.getTrackSlug(),
                session.getTargetRole(),
                session.getTargetLevel(),
                session.getMode(),
                session.getInterviewLanguage(),
                session.getInterviewerPersona(),
                nextDifficulty,
                (int) phaseTurnCountAfterMove,
                text,
                req.codeSnapshot(),
                ragChunks,
                history
        );

        InterviewMessageEntity assistantMsg = saveMessage(
                session.getId(), nextOrder + 1, "assistant", nextPhase,
                session.getCommunicationMode(), reply.content(), reply.citationSlug(), reply.citationLabel()
        );

        session.setTokensUsed(Math.min(aiProperties.getMaxTokensPerSession(), session.getTokensUsed() + reply.estimatedTokens()));
        sessionRepository.save(session);

        return new InterviewTurnResponse(
                session.getId().toString(),
                nextPhase,
                session.getDifficultyLevel(),
                session.getToolStepsUsed(),
                session.getTokensUsed(),
                reply.providerUsed(),
                toMessageDto(assistantMsg),
                null
        );
    }

    public SseEmitter streamMessage(UUID userId, String sessionIdRaw, SendMessageRequest req) {
        SseEmitter emitter = new SseEmitter(30_000L);
        InterviewTurnResponse turn = sendMessage(userId, sessionIdRaw, req);

        CompletableFuture.runAsync(() -> {
            try {
                emitter.send(SseEmitter.event().name("meta").data(Map.of(
                        "sessionId", turn.sessionId(),
                        "currentPhase", turn.currentPhase(),
                        "difficultyLevel", turn.difficultyLevel(),
                        "providerUsed", turn.providerUsed()
                )));
                String[] words = turn.assistantMessage().content().split(" ");
                StringBuilder chunk = new StringBuilder();
                for (int i = 0; i < words.length; i++) {
                    if (chunk.length() > 0) chunk.append(' ');
                    chunk.append(words[i]);
                    if ((i + 1) % 3 == 0 || i == words.length - 1) {
                        emitter.send(SseEmitter.event().name("token").data(Map.of("text", chunk.toString())));
                        chunk.setLength(0);
                        Thread.sleep(20);
                    }
                }
                emitter.send(SseEmitter.event().name("done").data(turn));
                emitter.complete();
            } catch (Exception ex) {
                emitter.completeWithError(ex);
            }
        });
        return emitter;
    }

    @Transactional
    public InterviewTurnResponse advancePhase(UUID userId, String sessionIdRaw) {
        InterviewSessionEntity session = requireOwnedSession(userId, sessionIdRaw);
        ensureActive(session);

        int idx = NATURAL_PHASES.indexOf(session.getCurrentPhase());
        String nextPhase = (idx >= 0 && idx < NATURAL_PHASES.size() - 1)
                ? NATURAL_PHASES.get(idx + 1)
                : "WRAP_UP_SCORECARD";
        session.setCurrentPhase(nextPhase);

        List<RagChunkResult> ragChunks = knowledgeRagClient.searchContext(session.getTrackSlug(), session.getTrackSlug(), 1);
        InterviewLlmGateway.LlmGenerationResult reply = llmGateway.generateReply(
                nextPhase,
                session.getTrackSlug(),
                session.getTargetRole(),
                session.getTargetLevel(),
                session.getMode(),
                session.getInterviewLanguage(),
                session.getInterviewerPersona(),
                session.getDifficultyLevel(),
                1,
                "",
                null,
                ragChunks
        );

        int nextOrder = messageRepository.findBySessionIdOrderByTurnOrderAsc(session.getId()).size() + 1;
        InterviewMessageEntity assistantMsg = saveMessage(
                session.getId(), nextOrder, "assistant", nextPhase,
                session.getCommunicationMode(), reply.content(), reply.citationSlug(), reply.citationLabel()
        );
        session.setTokensUsed(Math.min(aiProperties.getMaxTokensPerSession(), session.getTokensUsed() + reply.estimatedTokens()));
        sessionRepository.save(session);

        return new InterviewTurnResponse(
                session.getId().toString(),
                nextPhase,
                session.getDifficultyLevel(),
                session.getToolStepsUsed(),
                session.getTokensUsed(),
                reply.providerUsed(),
                toMessageDto(assistantMsg),
                null
        );
    }

    @Transactional
    public InterviewTurnResponse requestHint(UUID userId, String sessionIdRaw) {
        InterviewSessionEntity session = requireOwnedSession(userId, sessionIdRaw);
        ensureActive(session);
        List<RagChunkResult> ragChunks = knowledgeRagClient.searchContext(session.getTrackSlug(), session.getTrackSlug(), 1);
        InterviewLlmGateway.LlmGenerationResult hint = llmGateway.generateHint(
                session.getCurrentPhase(), session.getTrackSlug(), session.getInterviewLanguage(), ragChunks
        );
        int nextOrder = messageRepository.findBySessionIdOrderByTurnOrderAsc(session.getId()).size() + 1;
        InterviewMessageEntity msg = saveMessage(
                session.getId(), nextOrder, "assistant", session.getCurrentPhase(),
                session.getCommunicationMode(), hint.content(), hint.citationSlug(), hint.citationLabel()
        );
        session.setTokensUsed(Math.min(aiProperties.getMaxTokensPerSession(), session.getTokensUsed() + hint.estimatedTokens()));
        sessionRepository.save(session);

        return new InterviewTurnResponse(
                session.getId().toString(),
                session.getCurrentPhase(),
                session.getDifficultyLevel(),
                session.getToolStepsUsed(),
                session.getTokensUsed(),
                hint.providerUsed(),
                toMessageDto(msg),
                null
        );
    }

    @Transactional
    public InterviewTurnResponse reviewIdeCode(UUID userId, String sessionIdRaw, ReviewCodeToolRequest req) {
        InterviewSessionEntity session = requireOwnedSession(userId, sessionIdRaw);
        ensureActive(session);

        if (session.getToolStepsUsed() >= aiProperties.getMaxToolSteps()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Đã đạt giới hạn tối đa " + aiProperties.getMaxToolSteps() + " lượt AI gọi công cụ chấm code trong phiên này.");
        }

        String sandboxId = normalizeOrDefault(req.sandboxId(), normalizeOrDefault(session.getSandboxId(), "sbx-interview"));
        Map<String, String> files = (req.files() != null && !req.files().isEmpty())
                ? req.files()
                : sandboxToolClient.readWorkspaceFiles(sandboxId);
        int langId = req.languageId() != null ? req.languageId() : 91;

        SandboxToolRunResult judge0Result = sandboxToolClient.executeCodeWithJudge0(
                sandboxId, langId, req.activeFile(), files, req.stdin(), req.expectedOutput()
        );

        session.setToolStepsUsed(session.getToolStepsUsed() + 1);
        session.setCurrentPhase("LIVE_CODING_DESIGN");
        try {
            session.setLatestJudge0Json(objectMapper.writeValueAsString(judge0Result));
        } catch (Exception ignored) {
            // keep running
        }

        int nextOrder = messageRepository.findBySessionIdOrderByTurnOrderAsc(session.getId()).size() + 1;
        List<RagChunkResult> ragChunks = knowledgeRagClient.searchContext(session.getTrackSlug() + " testing edge case Big-O", session.getTrackSlug(), 2);
        String toolSummary = "@Tool read_workspace_files + execute_code_with_judge0 + retrieve_kb_context -> "
                + judge0Result.statusLabel() + " (" + judge0Result.passedCases() + "/" + judge0Result.totalCases()
                + " tests, " + judge0Result.timeMs() + "ms, " + Math.max(1, Math.round(judge0Result.memoryKb() / 1024f)) + "MB, "
                + ragChunks.size() + " KB chunks)";
        saveMessage(session.getId(), nextOrder, "tool", "LIVE_CODING_DESIGN", "TOOL", toolSummary, null, null);

        InterviewLlmGateway.LlmGenerationResult reply = llmGateway.generateCodeReviewReply(
                session.getTrackSlug(), session.getInterviewLanguage(), session.getTargetLevel(), judge0Result, ragChunks, files
        );

        InterviewMessageEntity assistantMsg = saveMessage(
                session.getId(), nextOrder + 1, "assistant", "LIVE_CODING_DESIGN",
                session.getCommunicationMode(), reply.content(), reply.citationSlug(), reply.citationLabel()
        );
        session.setTokensUsed(Math.min(aiProperties.getMaxTokensPerSession(), session.getTokensUsed() + reply.estimatedTokens()));
        sessionRepository.save(session);

        return new InterviewTurnResponse(
                session.getId().toString(),
                "LIVE_CODING_DESIGN",
                session.getDifficultyLevel(),
                session.getToolStepsUsed(),
                session.getTokensUsed(),
                reply.providerUsed(),
                toMessageDto(assistantMsg),
                judge0Result
        );
    }

    @Transactional
    public InterviewScorecardDto finishSession(UUID userId, String sessionIdRaw, FinishInterviewRequest req) {
        InterviewSessionEntity session = requireOwnedSession(userId, sessionIdRaw);
        List<InterviewMessageEntity> messages = messageRepository.findBySessionIdOrderByTurnOrderAsc(session.getId());

        int userTurns = 0;
        int totalChars = 0;
        for (InterviewMessageEntity m : messages) {
            if ("user".equals(m.getRole())) {
                userTurns++;
                totalChars += m.getContent() != null ? m.getContent().length() : 0;
            }
        }

        if (req != null && req.tabSwitchCount() != null && req.tabSwitchCount() > session.getTabSwitchCount()) {
            session.setTabSwitchCount(req.tabSwitchCount());
        }

        SandboxToolRunResult judge0Result = readStoredJudge0(session);
        if (judge0Result == null && req != null && req.judge0TotalCases() != null && req.judge0TotalCases() > 0) {
            judge0Result = new SandboxToolRunResult(
                    normalizeOrDefault(req.judge0StatusLabel(), "Accepted"),
                    req.judge0PassedCases() != null ? req.judge0PassedCases() : 0,
                    req.judge0TotalCases(),
                    req.judge0TimeMs() != null ? req.judge0TimeMs() : 85,
                    req.judge0MemoryKb() != null ? req.judge0MemoryKb() : 28_672,
                    "",
                    ""
            );
        }

        InterviewScorecardDto scorecard = careerFitEngine.evaluateAndPersistSession(
                session, userTurns, totalChars, judge0Result, session.getTargetLevel(), messages
        );

        session.setStatus("COMPLETED");
        session.setCurrentPhase("WRAP_UP_SCORECARD");
        session.setOverallScore(scorecard.overallScore());
        session.setRecommendation(scorecard.recommendation());
        session.setFinishedAt(Instant.now());
        session.setIntegritySignals("{\"tabSwitchCount\":" + session.getTabSwitchCount() + "}");
        sessionRepository.save(session);

        return scorecard;
    }

    @Transactional
    public void syncWeakFlashcard(UUID userId, String lessonSlug, String front, String back) {
        progressRadarClient.createWeakFlashcard(userId, lessonSlug, front, back);
    }

    @Transactional
    public FlashcardSyncResponseDto syncSessionFlashcards(UUID userId, String sessionIdRaw) {
        InterviewSessionEntity session = requireOwnedSession(userId, sessionIdRaw);
        InterviewScorecardDto card = careerFitEngine.loadSavedScorecard(session.getId());
        if (card == null || card.weakFlashcards() == null || card.weakFlashcards().isEmpty()) {
            return new FlashcardSyncResponseDto(session.getId().toString(), 0);
        }
        int synced = 0;
        for (WeakFlashcardDto fc : card.weakFlashcards()) {
            progressRadarClient.createWeakFlashcard(userId, fc.lessonSlug(), fc.frontQuestion(), fc.backAnswer());
            synced++;
        }
        return new FlashcardSyncResponseDto(session.getId().toString(), synced);
    }

    public CareerReadinessDto getCareerReadiness(UUID userId) {
        return careerFitEngine.getCareerReadiness(userId);
    }

    public LocalAiStatusDto getLocalAiStatus() {
        return llmGateway.probeLocalAiStatus();
    }

    @Transactional
    public void recordLiveTranscriptTurn(String sessionIdRaw, String userText, String assistantText) {
        if (sessionIdRaw == null || sessionIdRaw.isBlank()) {
            return;
        }
        UUID sessionId;
        try {
            sessionId = UUID.fromString(sessionIdRaw.trim());
        } catch (IllegalArgumentException ignored) {
            return;
        }
        Optional<InterviewSessionEntity> opt = sessionRepository.findById(sessionId);
        if (opt.isEmpty()) {
            return;
        }
        InterviewSessionEntity session = opt.get();
        if (!"ACTIVE".equalsIgnoreCase(session.getStatus())) {
            return;
        }
        List<InterviewMessageEntity> existing = messageRepository.findBySessionIdOrderByTurnOrderAsc(sessionId);
        int nextTurn = existing.size() + 1;
        String currentPhase = session.getCurrentPhase() != null ? session.getCurrentPhase() : "GREETING_INTRO";

        String cleanedUser = userText != null ? userText.trim() : "";
        String cleanedAssistant = assistantText != null ? assistantText.trim() : "";

        if (!cleanedUser.isEmpty()) {
            saveMessage(sessionId, nextTurn++, "USER", currentPhase, "VOICE", cleanedUser, null, null);
        }
        if (!cleanedAssistant.isEmpty()) {
            long userTurnsInPhase = existing.stream()
                    .filter(m -> "USER".equalsIgnoreCase(m.getRole()) && currentPhase.equalsIgnoreCase(m.getPhase()))
                    .count() + (cleanedUser.isEmpty() ? 0 : 1);
            String nextPhase = determineNextPhase(currentPhase, userTurnsInPhase);
            saveMessage(sessionId, nextTurn, "ASSISTANT", nextPhase, "VOICE", cleanedAssistant, null, null);
            session.setCurrentPhase(nextPhase);
            int estimatedTokens = (cleanedUser.length() + cleanedAssistant.length()) / 3;
            session.setTokensUsed(Math.min(aiProperties.getMaxTokensPerSession(), session.getTokensUsed() + estimatedTokens));
            sessionRepository.save(session);
        } else if (!cleanedUser.isEmpty()) {
            int estimatedTokens = cleanedUser.length() / 3;
            session.setTokensUsed(Math.min(aiProperties.getMaxTokensPerSession(), session.getTokensUsed() + estimatedTokens));
            sessionRepository.save(session);
        }
    }

    private String determineNextPhase(String currentPhase, long userTurnsInPhase) {
        return switch (currentPhase) {
            case "GREETING_INTRO" -> "CAREER_GOALS";
            case "CAREER_GOALS" -> "CORE_TECHNICAL";
            case "CORE_TECHNICAL" -> userTurnsInPhase >= 2 ? "LIVE_CODING_DESIGN" : "CORE_TECHNICAL";
            case "LIVE_CODING_DESIGN" -> userTurnsInPhase >= 2 ? "CANDIDATE_QA" : "LIVE_CODING_DESIGN";
            case "CANDIDATE_QA" -> userTurnsInPhase >= 2 ? "WRAP_UP_SCORECARD" : "CANDIDATE_QA";
            default -> "WRAP_UP_SCORECARD";
        };
    }

    private int initialDifficulty(String level) {
        return switch (level == null ? "Middle" : level) {
            case "Senior" -> 4;
            case "Middle" -> 3;
            case "Junior" -> 2;
            default -> 1;
        };
    }

    private SandboxToolRunResult readStoredJudge0(InterviewSessionEntity session) {
        if (session.getLatestJudge0Json() == null || session.getLatestJudge0Json().isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(session.getLatestJudge0Json(), SandboxToolRunResult.class);
        } catch (Exception ignored) {
            return null;
        }
    }

    private InterviewSessionEntity requireOwnedSession(UUID userId, String sessionIdRaw) {
        UUID sessionId;
        try {
            sessionId = UUID.fromString(sessionIdRaw);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã phiên phỏng vấn không hợp lệ.");
        }
        InterviewSessionEntity session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phiên phỏng vấn."));
        if (!session.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập phiên phỏng vấn của người khác.");
        }
        return session;
    }

    private void ensureActive(InterviewSessionEntity session) {
        if (!"ACTIVE".equalsIgnoreCase(session.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Phiên phỏng vấn đã kết thúc.");
        }
    }

    private InterviewMessageEntity saveMessage(
            UUID sessionId, int turnOrder, String role, String phase,
            String inputChannel, String content, String citationSlug, String citationLabel
    ) {
        InterviewMessageEntity msg = new InterviewMessageEntity();
        msg.setId(UUID.randomUUID());
        msg.setSessionId(sessionId);
        msg.setTurnOrder(turnOrder);
        msg.setRole(role);
        msg.setPhase(phase);
        msg.setInputChannel(inputChannel);
        msg.setContent(content);
        msg.setCitationSlug(citationSlug);
        msg.setCitationLabel(citationLabel);
        msg.setCreatedAt(Instant.now());
        return messageRepository.save(msg);
    }

    private InterviewMessageDto toMessageDto(InterviewMessageEntity m) {
        return new InterviewMessageDto(
                m.getId().toString(),
                m.getTurnOrder(),
                m.getRole(),
                m.getPhase(),
                m.getInputChannel(),
                m.getContent(),
                m.getCitationSlug(),
                m.getCitationLabel(),
                m.getCreatedAt().toString()
        );
    }

    private InterviewSessionDto toSessionDto(
            InterviewSessionEntity s,
            List<InterviewMessageDto> messages,
            InterviewScorecardDto scorecard
    ) {
        return new InterviewSessionDto(
                s.getId().toString(),
                s.getTitle(),
                s.getTrackSlug(),
                s.getTargetRole(),
                s.getTargetLevel(),
                s.getMode(),
                s.getCommunicationMode(),
                s.getInterviewLanguage(),
                s.getInterviewerPersona(),
                s.getProgrammingLanguage(),
                s.getCurrentPhase(),
                s.getDifficultyLevel(),
                s.getToolStepsUsed(),
                aiProperties.getMaxToolSteps(),
                s.getTokensUsed(),
                aiProperties.getMaxTokensPerSession(),
                s.getTabSwitchCount(),
                s.getBankId(),
                s.getBankVisibility(),
                s.getStatus(),
                s.getOverallScore(),
                s.getRecommendation(),
                s.getStartedAt().toString(),
                s.getFinishedAt() != null ? s.getFinishedAt().toString() : null,
                messages,
                scorecard
        );
    }

    private String normalizeOrDefault(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value.trim();
    }
}
