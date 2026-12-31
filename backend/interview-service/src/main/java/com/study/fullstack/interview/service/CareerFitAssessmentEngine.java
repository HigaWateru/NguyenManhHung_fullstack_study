package com.study.fullstack.interview.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.interview.client.ProgressRadarClient;
import com.study.fullstack.interview.entity.CompanyHiringProfileEntity;
import com.study.fullstack.interview.entity.InterviewEvaluationEntity;
import com.study.fullstack.interview.entity.InterviewMessageEntity;
import com.study.fullstack.interview.entity.InterviewSessionEntity;
import com.study.fullstack.interview.entity.UserCareerReadinessEntity;
import com.study.fullstack.interview.model.InterviewModels.*;
import com.study.fullstack.interview.repository.CompanyHiringProfileJpaRepository;
import com.study.fullstack.interview.repository.InterviewEvaluationJpaRepository;
import com.study.fullstack.interview.repository.UserCareerReadinessJpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
public class CareerFitAssessmentEngine {

    private static final List<String> LEVEL_ORDER = List.of("Fresher", "Junior", "Middle", "Senior");

    private final CompanyHiringProfileJpaRepository hiringProfileRepository;
    private final InterviewEvaluationJpaRepository evaluationRepository;
    private final UserCareerReadinessJpaRepository readinessRepository;
    private final ProgressRadarClient progressRadarClient;
    private final InterviewLlmGateway llmGateway;
    private final ObjectMapper objectMapper;

    public CareerFitAssessmentEngine(
            CompanyHiringProfileJpaRepository hiringProfileRepository,
            InterviewEvaluationJpaRepository evaluationRepository,
            UserCareerReadinessJpaRepository readinessRepository,
            ProgressRadarClient progressRadarClient,
            InterviewLlmGateway llmGateway,
            ObjectMapper objectMapper
    ) {
        this.hiringProfileRepository = hiringProfileRepository;
        this.evaluationRepository = evaluationRepository;
        this.readinessRepository = readinessRepository;
        this.progressRadarClient = progressRadarClient;
        this.llmGateway = llmGateway;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public void ensureDefaultHiringProfiles() {
        if (hiringProfileRepository.count() > 0) {
            return;
        }
        Instant now = Instant.now();
        List<CompanyHiringProfileEntity> seeds = List.of(
                buildProfile("hp-vietfin-be", "VietFin Tech", "FINTECH_HIGH_CONCURRENCY",
                        "Backend Java Microservices Engineer", "Middle",
                        "java,spring,sql,microservices,kafka", 78, "bank-vietfin-java",
                        "APPROVED", true,
                        "Chú trọng tính nhất quán giao dịch, khóa dữ liệu PostgreSQL và khả năng chịu lỗi liên dịch vụ.", now),
                buildProfile("hp-cloudscale-fe", "CloudScale Labs", "STARTUP_FULLSTACK_AGILE",
                        "Frontend React & TypeScript Engineer", "Junior",
                        "typescript,react,javascript,css,api", 72, "bank-cloudscale-react",
                        "APPROVED", true,
                        "Ưu tiên tốc độ giao hàng, tư duy component sạch và kiểm soát race condition phía trình duyệt.", now),
                buildProfile("hp-fincore-ent", "FinCore Enterprise", "ENTERPRISE_MICROSERVICES",
                        "Fullstack Java & React Engineer", "Middle",
                        "java,spring,typescript,react,docker,sql", 75, "bank-community-jpa",
                        "APPROVED", true,
                        "Đề cao quy chuẩn kiến trúc phân tầng, bảo mật RS256, tài liệu rõ ràng và khả năng phối hợp team lớn.", now),
                buildProfile("hp-novastart-out", "NovaStart Delivery", "OUTSOURCING_FAST_DELIVERY",
                        "Junior Fullstack Developer", "Fresher",
                        "java,typescript,react,sql,git", 65, null,
                        "APPROVED", true,
                        "Phù hợp ứng viên nền tảng vững, giao tiếp mạch lạc và học nhanh qua dự án thực tế.", now),
                buildProfile("hp-private-internal", "ApexPay Internal Only", "FINTECH_HIGH_CONCURRENCY",
                        "Senior Core Trading (Nội bộ)", "Senior",
                        "java,sql,kafka", 85, "bank-private-fintech",
                        "APPROVED", false,
                        "Hồ sơ nội bộ không công khai, tuyệt đối không đưa vào gợi ý chung.", now),
                buildProfile("hp-cloudscale-fs-pending", "CloudScale Labs", "STARTUP_FULLSTACK_AGILE",
                        "Middle Fullstack Engineer (React + Java)", "Middle",
                        "typescript,react,java,spring,sql", 76, "bank-cloudscale-react",
                        "PENDING_REVIEW", false,
                        "Đề xuất bộ tiêu chí phỏng vấn Fullstack cho vòng kỹ thuật CloudScale Labs.", now),
                buildProfile("hp-novapay-be-pending", "NovaPay Gateway", "FINTECH_HIGH_CONCURRENCY",
                        "Junior Backend Payment Engineer", "Junior",
                        "java,spring,postgresql,docker", 70, null,
                        "PENDING_REVIEW", false,
                        "Đánh giá nền tảng Java 21, Transaction ACID và đóng gói container cơ bản.", now)
        );
        seeds.get(0).setCompanyDomain("vietfin.vn");
        seeds.get(0).setSubmittedByEmail("hr@vietfin.vn");
        seeds.get(0).setMustHaveSkillsCsv("Java 21,Spring Cloud,PostgreSQL Locking");
        seeds.get(0).setNiceToHaveSkillsCsv("Kafka,Transactional Outbox");
        seeds.get(1).setCompanyDomain("cloudscale.io");
        seeds.get(1).setSubmittedByEmail("talent@cloudscale.io");
        seeds.get(1).setMustHaveSkillsCsv("TypeScript,React Fiber,REST API");
        seeds.get(1).setNiceToHaveSkillsCsv("WebSocket,Performance Profiling");
        seeds.get(2).setCompanyDomain("fincore.vn");
        seeds.get(2).setSubmittedByEmail("hr@fincore.vn");
        seeds.get(2).setMustHaveSkillsCsv("Java 21,React,RS256 Security");
        seeds.get(2).setNiceToHaveSkillsCsv("Docker,Redis");
        seeds.get(3).setCompanyDomain("novastart.io");
        seeds.get(3).setSubmittedByEmail("people@novastart.io");
        seeds.get(3).setMustHaveSkillsCsv("Java Core,SQL,Git");
        seeds.get(3).setNiceToHaveSkillsCsv("TypeScript,Scrum");
        seeds.get(4).setCompanyDomain("apexpay.internal");
        seeds.get(4).setSubmittedByEmail("core@apexpay.internal");
        seeds.get(4).setMustHaveSkillsCsv("Java Low-Latency,PostgreSQL,Kafka");
        seeds.get(4).setNiceToHaveSkillsCsv("Sysbox,Observability");
        seeds.get(5).setCompanyDomain("cloudscale.io");
        seeds.get(5).setSubmittedByEmail("talent@cloudscale.io");
        seeds.get(5).setMustHaveSkillsCsv("TypeScript,React Hooks,Java 21,Spring Boot");
        seeds.get(5).setNiceToHaveSkillsCsv("PostgreSQL EXPLAIN,Docker");
        seeds.get(6).setCompanyDomain("novapay.vn");
        seeds.get(6).setSubmittedByEmail("hiring@novapay.vn");
        seeds.get(6).setMustHaveSkillsCsv("Java 21,ACID Transactions,REST RFC 7807");
        seeds.get(6).setNiceToHaveSkillsCsv("Docker Multi-stage,Redis Rate Limit");
        hiringProfileRepository.saveAll(seeds);
    }

    @Transactional
    public InterviewScorecardDto evaluateAndPersistSession(
            InterviewSessionEntity session,
            int candidateTurns,
            int totalCandidateChars,
            SandboxToolRunResult judge0Result,
            String targetLevel
    ) {
        return evaluateAndPersistSession(session, candidateTurns, totalCandidateChars, judge0Result, targetLevel, List.of());
    }

    @Transactional
    public InterviewScorecardDto evaluateAndPersistSession(
            InterviewSessionEntity session,
            int candidateTurns,
            int totalCandidateChars,
            SandboxToolRunResult judge0Result,
            String targetLevel,
            List<InterviewMessageEntity> messages
    ) {
        ensureDefaultHiringProfiles();

        boolean isPrivateInvite = "PRIVATE_INVITE".equalsIgnoreCase(session.getBankVisibility());
        int commBase = Math.min(20, 10 + Math.min(6, candidateTurns) + (totalCandidateChars >= 240 ? 4 : totalCandidateChars >= 100 ? 2 : 0));
        int depthBonus = Math.min(10, totalCandidateChars / 90);
        int problemSolving = clamp(12 + Math.min(6, candidateTurns) + depthBonus / 2, 10, 20);
        int theoryScore = clamp(13 + depthBonus + (session.getDifficultyLevel() >= 4 ? 2 : 0), 10, 25);

        int codingScore;
        String codingComment;
        if (judge0Result != null && judge0Result.totalCases() > 0) {
            double ratio = (double) judge0Result.passedCases() / judge0Result.totalCases();
            codingScore = clamp((int) Math.round(ratio * 25), 6, 25);
            codingComment = "Chạy thực tế trên Judge0 đạt " + judge0Result.passedCases() + "/" + judge0Result.totalCases()
                    + " test (" + judge0Result.statusLabel() + ", " + judge0Result.timeMs() + "ms).";
        } else {
            codingScore = clamp(13 + Math.min(6, candidateTurns), 10, 20);
            codingComment = "Chưa có lượt chấm Judge0 trong phiên; điểm ước lượng từ phần giải thích thuật toán.";
        }

        int systemDesignScore = clamp(6 + Math.min(4, candidateTurns / 2) + (session.getDifficultyLevel() >= 4 ? 1 : 0), 4, 10);

        List<RubricItemDto> rubric = List.of(
                new RubricItemDto("Kiến thức nền tảng & Lý thuyết", theoryScore, 25,
                        "Nắm vững trọng tâm kiến thức Knowledge Base ở mức độ khó " + session.getDifficultyLevel() + "/5."),
                new RubricItemDto("Thực hành Code & Judge0", codingScore, 25, codingComment),
                new RubricItemDto("Tư duy giải quyết vấn đề", problemSolving, 20,
                        "Phân tích được nguyên nhân gốc và cách xử lý khi hệ thống gặp tình huống bất lợi."),
                new RubricItemDto("Thiết kế hệ thống & Trade-off", systemDesignScore, 10,
                        "Cần bổ sung thêm số liệu giám sát, SLO và phương án rollback rõ ràng hơn."),
                new RubricItemDto("Giao tiếp & Cấu trúc trả lời", commBase, 20,
                        "Hoàn thành " + candidateTurns + " lượt trao đổi với cấu trúc trình bày rõ ý.")
        );

        int overallScore = clamp(rubric.stream().mapToInt(RubricItemDto::score).sum(), 0, 100);
        String recommendation = overallScore >= 85 ? "Strong Hire"
                : overallScore >= 72 ? "Hire"
                : overallScore >= 60 ? "Lean Hire"
                : "Needs Improvement";

        String gapSlug = "1-frontend".equalsIgnoreCase(session.getTrackSlug()) ? "react-core"
                : "3-database".equalsIgnoreCase(session.getTrackSlug()) ? "transactions-isolation-locking"
                : "6-devops".equalsIgnoreCase(session.getTrackSlug()) ? "docker-containerization"
                : "spring-boot-microservices";

        List<KnowledgeGapDto> knowledgeGaps = List.of(
                new KnowledgeGapDto(
                        "Xử lý tải cao, trade-off & khả năng phục hồi",
                        "Nêu rõ ngưỡng Timeout, Circuit Breaker, Fallback và chỉ số latency p95/p99 khi phỏng vấn thật.",
                        gapSlug
                ),
                new KnowledgeGapDto(
                        "Phân tích edge cases & kiểm thử tự động",
                        "Luôn liệt kê 3 trường hợp biên trước khi chạy Judge0 để tránh sai sót logic.",
                        "javascript-typescript".equalsIgnoreCase(gapSlug) ? "javascript-typescript" : "jpa-hibernate-performance"
                )
        );

        String today = LocalDate.now().toString();
        List<WeakFlashcardDto> weakFlashcards = List.of(
                new WeakFlashcardDto(
                        "fc-ai-" + UUID.randomUUID().toString().substring(0, 8),
                        gapSlug,
                        "3 cơ chế bảo vệ bắt buộc khi service phụ thuộc chậm hoặc lỗi chập chờn?",
                        "Timeout để chặn request treo, Circuit Breaker ngắt mạch theo tỷ lệ lỗi, và Fallback trả phản hồi an toàn.",
                        today,
                        1
                ),
                new WeakFlashcardDto(
                        "fc-ai-" + UUID.randomUUID().toString().substring(0, 8),
                        "jpa-hibernate-performance",
                        "Vì sao kết hợp JOIN FETCH @OneToMany với Pageable dễ gây cảnh báo HHH90003004?",
                        "Hibernate buộc tải toàn bộ bản ghi vào RAM để phân trang; nên phân trang theo ID trước rồi fetch collection.",
                        today,
                        1
                )
        );

        // FR-18B Deterministic Level & Company Fit
        String estimatedLevel = estimateLevel(overallScore);
        int levelConfidence = clamp(58 + candidateTurns * 4 + (judge0Result != null ? 10 : 0), 55, 94);
        String targetComparison = compareWithTarget(estimatedLevel, targetLevel);
        List<LevelGapDto> levelGaps = buildLevelGaps(targetLevel, theoryScore * 4, codingScore * 4, systemDesignScore * 10, commBase * 5, gapSlug);

        List<ArchetypeFitDto> archetypeFits;
        List<CompanyFitDto> companyFits;
        String privacyNote;
        String aiExplanation;

        if (isPrivateInvite) {
            archetypeFits = List.of();
            companyFits = List.of();
            privacyNote = "Phiên làm đề riêng tư (Private Invite): hệ thống đã tắt mục gợi ý công ty khác và cô lập dữ liệu phiên này khỏi tập gợi ý chung.";
        } else {
            archetypeFits = computeArchetypeFits(theoryScore * 4, codingScore * 4, problemSolving * 5, systemDesignScore * 10, commBase * 5);
            companyFits = computePublicCompanyFits(session.getTrackSlug(), session.getProgrammingLanguage(), overallScore, estimatedLevel);
            privacyNote = "Đánh giá riêng tư chỉ hiển thị cho chính bạn, không công khai cho nhà tuyển dụng.";
        }

        aiExplanation = llmGateway.generateCareerFitExplanation(
                session.getInterviewLanguage(),
                isPrivateInvite,
                overallScore,
                estimatedLevel,
                levelConfidence,
                targetLevel,
                targetComparison,
                archetypeFits,
                companyFits,
                candidateTurns
        );

        List<QuestionAnalysisDto> questionAnalyses = buildQuestionAnalyses(messages);
        if (messages != null && !messages.isEmpty()) {
            int aiAdjust = 0;
            String strengthOverride = null;
            String improvementOverride = null;
            String firstUser = messages.stream()
                    .filter(m -> "user".equals(m.getRole()) && m.getContent() != null && m.getContent().length() >= 30)
                    .map(InterviewMessageEntity::getContent)
                    .findFirst().orElse("");
            String firstPrompt = messages.stream()
                    .filter(m -> "assistant".equals(m.getRole()) && m.getContent() != null)
                    .map(InterviewMessageEntity::getContent)
                    .findFirst().orElse("");
            if (!firstUser.isBlank() && !firstPrompt.isBlank()) {
                Optional<InterviewLlmGateway.GeminiTextGrade> graded =
                        llmGateway.gradeTextAnswerWithGemini(firstPrompt, firstUser, targetLevel);
                if (graded.isPresent()) {
                    if (graded.get().theoryBonus() != null) {
                        aiAdjust = graded.get().theoryBonus();
                    }
                    if (!graded.get().strength().isBlank()) {
                        strengthOverride = graded.get().strength();
                    }
                    if (!graded.get().improvement().isBlank()) {
                        improvementOverride = graded.get().improvement();
                    }
                }
                OptionalDouble sim = llmGateway.computeGeminiEmbeddingSimilarity(firstPrompt, firstUser);
                if (sim.isPresent() && sim.getAsDouble() >= 0.72) {
                    aiAdjust += 1;
                }
            }
            if ((aiAdjust != 0 || strengthOverride != null || improvementOverride != null) && !questionAnalyses.isEmpty()) {
                QuestionAnalysisDto first = questionAnalyses.get(0);
                int adjusted = clamp(first.score() + aiAdjust, 5, first.maxScore());
                List<QuestionAnalysisDto> mutable = new ArrayList<>(questionAnalyses);
                mutable.set(0, new QuestionAnalysisDto(
                        first.turnNumber(),
                        first.phase(),
                        first.questionPrompt(),
                        first.candidateSummary(),
                        adjusted,
                        first.maxScore(),
                        strengthOverride != null ? strengthOverride : first.strength(),
                        improvementOverride != null ? improvementOverride : first.improvement()
                ));
                questionAnalyses = mutable;
            }
        }

        CareerFitAssessmentDto careerFit = new CareerFitAssessmentDto(
                estimatedLevel,
                levelConfidence,
                targetLevel,
                targetComparison,
                isPrivateInvite,
                privacyNote,
                levelGaps,
                archetypeFits,
                companyFits,
                aiExplanation
        );

        InterviewScorecardDto scorecard = new InterviewScorecardDto(
                session.getId().toString(),
                overallScore,
                recommendation,
                rubric,
                knowledgeGaps,
                weakFlashcards,
                questionAnalyses,
                careerFit,
                Instant.now().toString()
        );

        try {
            InterviewEvaluationEntity eval = new InterviewEvaluationEntity();
            eval.setId(UUID.randomUUID());
            eval.setSessionId(session.getId());
            eval.setUserId(session.getUserId());
            eval.setOverallScore(overallScore);
            eval.setRecommendation(recommendation);
            eval.setEstimatedLevel(estimatedLevel);
            eval.setLevelConfidence(levelConfidence);
            eval.setPrivateInviteIsolated(isPrivateInvite);
            eval.setScorecardJson(objectMapper.writeValueAsString(scorecard));
            eval.setCreatedAt(Instant.now());
            evaluationRepository.save(eval);
        } catch (Exception ex) {
            throw new IllegalStateException("Không thể lưu kết quả đánh giá phỏng vấn.", ex);
        }

        // Update accumulated OWNER_ONLY readiness ONLY from non-PRIVATE_INVITE sessions
        if (!isPrivateInvite) {
            recomputeUserCareerReadiness(session.getUserId(), session.getTrackSlug(), session.getProgrammingLanguage(), targetLevel);
        }

        return scorecard;
    }

    @Transactional(readOnly = true)
    public InterviewScorecardDto loadSavedScorecard(UUID sessionId) {
        return evaluationRepository.findBySessionId(sessionId)
                .map(eval -> {
                    try {
                        InterviewScorecardDto dto = objectMapper.readValue(eval.getScorecardJson(), InterviewScorecardDto.class);
                        if (dto.questionAnalyses() == null) {
                            return new InterviewScorecardDto(
                                    dto.sessionId(), dto.overallScore(), dto.recommendation(),
                                    dto.rubric(), dto.knowledgeGaps(), dto.weakFlashcards(),
                                    List.of(), dto.careerFit(), dto.completedAt()
                            );
                        }
                        return dto;
                    } catch (Exception ignored) {
                        return null;
                    }
                })
                .orElse(null);
    }

    private List<QuestionAnalysisDto> buildQuestionAnalyses(List<InterviewMessageEntity> messages) {
        if (messages == null || messages.isEmpty()) {
            return List.of();
        }
        List<QuestionAnalysisDto> analyses = new ArrayList<>();
        String lastPrompt = null;
        int turnIdx = 0;
        for (InterviewMessageEntity m : messages) {
            if ("assistant".equals(m.getRole())) {
                lastPrompt = m.getContent();
            } else if ("user".equals(m.getRole())) {
                turnIdx++;
                String ans = m.getContent() == null ? "" : m.getContent().trim();
                int len = ans.length();
                int score = clamp(len >= 160 ? 9 : len >= 80 ? 8 : len >= 40 ? 7 : 6, 5, 10);
                String strength = len >= 100
                        ? "Diễn đạt đầy đủ, có bối cảnh và chi tiết kỹ thuật rõ ràng."
                        : "Trả lời đúng trọng tâm câu hỏi.";
                String improvement = len >= 120
                        ? "Bổ sung thêm số liệu đo lường thực tế (latency, error rate, trade-off)."
                        : "Mở rộng thêm ví dụ thực tế và trường hợp biên để tăng tính thuyết phục.";
                String promptPreview = lastPrompt == null ? "Câu hỏi mở đầu"
                        : (lastPrompt.length() > 160 ? lastPrompt.substring(0, 160) + "..." : lastPrompt);
                String ansPreview = ans.length() > 180 ? ans.substring(0, 180) + "..." : ans;
                analyses.add(new QuestionAnalysisDto(turnIdx, m.getPhase(), promptPreview, ansPreview, score, 10, strength, improvement));
            }
        }
        return analyses;
    }

    @Transactional(readOnly = true)
    public CareerReadinessDto getCareerReadiness(UUID userId) {
        ensureDefaultHiringProfiles();
        Optional<UserCareerReadinessEntity> existing = readinessRepository.findById(userId);
        if (existing.isPresent()) {
            try {
                return objectMapper.readValue(existing.get().getAssessmentJson(), CareerReadinessDto.class);
            } catch (Exception ignored) {
                // fallback to fresh compute below
            }
        }
        Map<String, Integer> mastery = progressRadarClient.fetchTrackMastery(userId);
        int avgMastery = mastery.isEmpty() ? 0
                : (int) Math.round(mastery.values().stream().mapToInt(Integer::intValue).average().orElse(0));
        String estimatedLevel = avgMastery >= 78 ? "Middle" : avgMastery >= 55 ? "Junior" : "Fresher";
        List<ArchetypeFitDto> archetypes = computeArchetypeFits(avgMastery, avgMastery, avgMastery, Math.max(40, avgMastery - 8), Math.max(55, avgMastery));
        List<CompanyFitDto> companies = computePublicCompanyFits("2-backend", "java", avgMastery, estimatedLevel);
        List<LevelGapDto> gaps = buildLevelGaps("Middle", avgMastery, avgMastery, Math.max(35, avgMastery - 10), Math.max(50, avgMastery), "spring-boot-microservices");

        return new CareerReadinessDto(
                estimatedLevel,
                55,
                avgMastery,
                0,
                "Cần thêm phiên phỏng vấn để tăng độ tin cậy",
                gaps,
                archetypes,
                companies,
                "Chưa có phiên phỏng vấn hoàn chỉnh nào. Đánh giá tạm tính từ bản đồ năng lực Knowledge Base hiện tại của bạn.",
                Instant.now().toString()
        );
    }

    private void recomputeUserCareerReadiness(UUID userId, String trackSlug, String programmingLanguage, String targetLevel) {
        List<InterviewEvaluationEntity> history = evaluationRepository
                .findByUserIdAndPrivateInviteIsolatedFalseOrderByCreatedAtDesc(userId);
        if (history.isEmpty()) {
            return;
        }
        // Time-weighted average giving higher priority to recent sessions
        double weightedSum = 0;
        double totalWeight = 0;
        for (int i = 0; i < Math.min(history.size(), 6); i++) {
            double w = Math.max(0.4, 1.0 - i * 0.15);
            weightedSum += history.get(i).getOverallScore() * w;
            totalWeight += w;
        }
        int weightedScore = (int) Math.round(weightedSum / totalWeight);
        Map<String, Integer> mastery = progressRadarClient.fetchTrackMastery(userId);
        int avgMastery = mastery.isEmpty() ? weightedScore
                : (int) Math.round(mastery.values().stream().mapToInt(Integer::intValue).average().orElse(weightedScore));
        int combined = (int) Math.round(weightedScore * 0.7 + avgMastery * 0.3);

        String estimatedLevel = estimateLevel(combined);
        int confidence = clamp(62 + Math.min(history.size() * 6, 30), 60, 95);
        String comparison = compareWithTarget(estimatedLevel, targetLevel);

        List<ArchetypeFitDto> archetypes = computeArchetypeFits(combined, combined, combined, Math.max(40, combined - 6), Math.min(95, combined + 4));
        List<CompanyFitDto> companies = computePublicCompanyFits(trackSlug, programmingLanguage, combined, estimatedLevel);
        List<LevelGapDto> gaps = buildLevelGaps(targetLevel, combined, combined, Math.max(40, combined - 8), Math.min(95, combined + 4), "spring-boot-microservices");

        String explanation = "Tổng hợp từ " + history.size() + " phiên phỏng vấn tự luyện (ưu tiên phiên gần nhất) và bản đồ kỹ năng 7 chuyên đề. "
                + "Trình độ ước lượng hiện tại: " + estimatedLevel + " (độ tin cậy " + confidence + "%).";

        CareerReadinessDto readiness = new CareerReadinessDto(
                estimatedLevel,
                confidence,
                combined,
                history.size(),
                comparison,
                gaps,
                archetypes,
                companies,
                explanation,
                Instant.now().toString()
        );
        try {
            UserCareerReadinessEntity entity = readinessRepository.findById(userId).orElseGet(UserCareerReadinessEntity::new);
            entity.setUserId(userId);
            entity.setEstimatedLevel(estimatedLevel);
            entity.setLevelConfidence(confidence);
            entity.setWeightedScore(combined);
            entity.setEvaluatedSessions(history.size());
            entity.setAssessmentJson(objectMapper.writeValueAsString(readiness));
            entity.setUpdatedAt(Instant.now());
            readinessRepository.save(entity);
        } catch (Exception ignored) {
            // Non-fatal cache update
        }
    }

    private List<ArchetypeFitDto> computeArchetypeFits(int theoryPct, int codingPct, int problemPct, int designPct, int commPct) {
        int fintech = clamp((int) Math.round(codingPct * 0.35 + problemPct * 0.30 + designPct * 0.25 + theoryPct * 0.10), 0, 100);
        int enterprise = clamp((int) Math.round(theoryPct * 0.30 + designPct * 0.30 + commPct * 0.20 + codingPct * 0.20), 0, 100);
        int startup = clamp((int) Math.round(codingPct * 0.35 + commPct * 0.30 + problemPct * 0.25 + theoryPct * 0.10), 0, 100);
        int outsourcing = clamp((int) Math.round(commPct * 0.35 + codingPct * 0.30 + theoryPct * 0.20 + problemPct * 0.15), 0, 100);

        List<ArchetypeFitDto> list = new ArrayList<>(List.of(
                new ArchetypeFitDto("fintech", "Fintech / High-Concurrency Product", fintech, tierOf(fintech),
                        "Ưu tiên độ chính xác giao dịch, xử lý khóa dữ liệu và hiệu năng ổn định."),
                new ArchetypeFitDto("enterprise", "Enterprise / Microservices", enterprise, tierOf(enterprise),
                        "Cần kiến trúc sạch, bảo mật phân tầng và tài liệu kỹ thuật rõ ràng."),
                new ArchetypeFitDto("startup", "Startup / Fullstack Agile", startup, tierOf(startup),
                        "Phù hợp phong cách triển khai nhanh, chủ động xử lý trọn luồng tính năng."),
                new ArchetypeFitDto("outsourcing", "Outsourcing / Fast Delivery", outsourcing, tierOf(outsourcing),
                        "Nhấn mạnh giao tiếp mạch lạc, tuân thủ quy trình và thích ứng công nghệ.")
        ));
        list.sort(Comparator.comparingInt(ArchetypeFitDto::fitScore).reversed());
        return list;
    }

    private List<CompanyFitDto> computePublicCompanyFits(String trackSlug, String programmingLanguage, int baseScore, String estimatedLevel) {
        // ONLY APPROVED & PUBLIC profiles — PRIVATE_INVITE / internal records are strictly excluded
        List<CompanyHiringProfileEntity> profiles = hiringProfileRepository.findByApprovalStatusAndIsPublicTrue("APPROVED");
        String langToken = programmingLanguage == null ? "" : programmingLanguage.toLowerCase();
        String trackToken = trackSlug == null ? "" : trackSlug.toLowerCase();
        int estIdx = Math.max(0, LEVEL_ORDER.indexOf(estimatedLevel));

        List<CompanyFitDto> results = new ArrayList<>();
        for (CompanyHiringProfileEntity p : profiles) {
            if (!p.isPublic()) continue;
            String stack = p.getTechStackCsv().toLowerCase();
            int stackBonus = 0;
            if (!langToken.isBlank() && stack.contains(langToken.split(" ")[0])) stackBonus += 8;
            if (trackToken.contains("frontend") && (stack.contains("react") || stack.contains("typescript"))) stackBonus += 6;
            if (trackToken.contains("backend") && (stack.contains("java") || stack.contains("spring"))) stackBonus += 6;
            if (trackToken.contains("database") && stack.contains("sql")) stackBonus += 6;
            if (trackToken.contains("devops") && stack.contains("docker")) stackBonus += 6;

            int reqIdx = Math.max(0, LEVEL_ORDER.indexOf(p.getTargetLevel()));
            int levelDeltaPenalty = reqIdx > estIdx ? (reqIdx - estIdx) * 8 : 0;
            int fitScore = clamp((int) Math.round(baseScore * 0.86 + stackBonus - levelDeltaPenalty + (baseScore >= p.getMinPassScore() ? 6 : 0)), 35, 98);

            results.add(new CompanyFitDto(
                    p.getId(),
                    p.getCompanyName(),
                    p.getPositionTitle(),
                    p.getTargetLevel(),
                    fitScore,
                    tierOf(fitScore),
                    p.getTechStackCsv(),
                    p.getLinkedChallengeBankId(),
                    p.getSummary()
            ));
        }
        results.sort(Comparator.comparingInt(CompanyFitDto::fitScore).reversed());
        return results;
    }

    private List<LevelGapDto> buildLevelGaps(String targetLevel, int theoryPct, int codingPct, int designPct, int commPct, String gapSlug) {
        int targetScore = switch (targetLevel == null ? "Middle" : targetLevel) {
            case "Senior" -> 85;
            case "Middle" -> 75;
            case "Junior" -> 62;
            default -> 50;
        };
        return List.of(
                new LevelGapDto("Thực hành Code & Judge0", codingPct, targetScore, estimateLevel(codingPct),
                        codingPct >= targetScore ? "Đạt chuẩn mục tiêu, duy trì luyện bài khó." : "Tăng tốc độ hoàn thiện logic và kiểm thử trường hợp biên.", gapSlug),
                new LevelGapDto("Thiết kế hệ thống & Trade-off", designPct, targetScore, estimateLevel(designPct),
                        designPct >= targetScore ? "Tư duy kiến trúc tốt cho cấp độ hiện tại." : "Ôn lại Circuit Breaker, Outbox Pattern và cách đo SLO.", "microservices-master-guide"),
                new LevelGapDto("Giao tiếp & Lập luận kỹ thuật", commPct, targetScore, estimateLevel(commPct),
                        commPct >= targetScore ? "Diễn đạt mạch lạc, dễ theo dõi." : "Áp dụng khung trả lời STAR và nêu rõ giả định trước khi phân tích.", "ai-integration-foundation")
        );
    }

    private String estimateLevel(int score) {
        if (score >= 86) return "Senior";
        if (score >= 73) return "Middle";
        if (score >= 58) return "Junior";
        return "Fresher";
    }

    private String compareWithTarget(String estimated, String target) {
        int estIdx = LEVEL_ORDER.indexOf(estimated);
        int tgtIdx = LEVEL_ORDER.indexOf(target);
        if (estIdx < 0 || tgtIdx < 0) return "Đạt chuẩn";
        if (estIdx > tgtIdx) return "Vượt mức";
        if (estIdx == tgtIdx) return "Đạt chuẩn";
        if (tgtIdx - estIdx == 1) return "Cận chuẩn";
        return "Cần bổ sung";
    }

    private String tierOf(int fitScore) {
        if (fitScore >= 80) return "Strong Fit";
        if (fitScore >= 65) return "Potential Fit";
        return "Need Preparation";
    }

    private int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    private CompanyHiringProfileEntity buildProfile(
            String id, String companyName, String archetype, String positionTitle,
            String targetLevel, String techStackCsv, int minPassScore, String bankId,
            String approvalStatus, boolean isPublic, String summary, Instant now
    ) {
        CompanyHiringProfileEntity e = new CompanyHiringProfileEntity();
        e.setId(id);
        e.setCompanyName(companyName);
        e.setArchetype(archetype);
        e.setPositionTitle(positionTitle);
        e.setTargetLevel(targetLevel);
        e.setTechStackCsv(techStackCsv);
        e.setMinPassScore(minPassScore);
        e.setRubricWeightsJson("{\"coding\":35,\"theory\":25,\"problemSolving\":20,\"systemDesign\":10,\"communication\":10}");
        e.setLinkedChallengeBankId(bankId);
        e.setApprovalStatus(approvalStatus);
        e.setPublic(isPublic);
        e.setSummary(summary);
        e.setUpdatedAt(now);
        return e;
    }
}
