package com.study.fullstack.interview.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;
import java.util.Map;

public final class InterviewModels {

    private InterviewModels() {
    }

    public record RagChunkResult(
            String lessonSlug,
            String sectionHeading,
            String sourcePath,
            String snippet,
            double score
    ) {}

    public record SandboxToolRunResult(
            String statusLabel,
            int passedCases,
            int totalCases,
            int timeMs,
            int memoryKb,
            String stdout,
            String stderr
    ) {}

    public record StartInterviewRequest(
            String title,
            String trackSlug,
            String targetRole,
            String targetLevel,
            String mode,
            String communicationMode,
            String interviewLanguage,
            String interviewerPersona,
            String programmingLanguage,
            String sandboxId,
            String bankId,
            String bankVisibility,
            String initialQuestion,
            String lessonSlug,
            String citationLabel
    ) {}

    public record SendMessageRequest(
            String content,
            String inputChannel,
            String codeSnapshot,
            Integer tabSwitchCount
    ) {}

    public record ReviewCodeToolRequest(
            String sandboxId,
            Integer languageId,
            String activeFile,
            Map<String, String> files,
            String stdin,
            String expectedOutput
    ) {}

    public record FinishInterviewRequest(
            Integer tabSwitchCount,
            Integer judge0PassedCases,
            Integer judge0TotalCases,
            Integer judge0TimeMs,
            Integer judge0MemoryKb,
            String judge0StatusLabel
    ) {}

    public record VoiceTtsRequest(
            String text,
            String persona,
            String language
    ) {}

    public record VoiceSttResponseDto(
            String text,
            String engine,
            String language,
            long latencyMs
    ) {}

    public record LocalAiStatusDto(
            String activeProvider,
            boolean geminiConfigured,
            String geminiChatModel,
            String geminiEmbeddingModel,
            boolean whisperReady,
            String whisperModel,
            boolean piperReady
    ) {}

    public record InterviewMessageDto(
            String id,
            int turnOrder,
            String role,
            String phase,
            String inputChannel,
            String content,
            String citationSlug,
            String citationLabel,
            String createdAt
    ) {}

    public record InterviewSessionDto(
            String sessionId,
            String title,
            String trackSlug,
            String targetRole,
            String targetLevel,
            String mode,
            String communicationMode,
            String interviewLanguage,
            String interviewerPersona,
            String programmingLanguage,
            String currentPhase,
            int difficultyLevel,
            int toolStepsUsed,
            int maxToolSteps,
            int tokensUsed,
            int tokenBudget,
            int tabSwitchCount,
            String bankId,
            String bankVisibility,
            String status,
            Integer overallScore,
            String recommendation,
            String startedAt,
            String finishedAt,
            List<InterviewMessageDto> messages,
            InterviewScorecardDto scorecard
    ) {}

    public record InterviewTurnResponse(
            String sessionId,
            String currentPhase,
            int difficultyLevel,
            int toolStepsUsed,
            int tokensUsed,
            String providerUsed,
            InterviewMessageDto assistantMessage,
            SandboxToolRunResult judge0Report
    ) {}

    public record InterviewHistorySummaryDto(
            String id,
            String title,
            String mode,
            String communicationMode,
            String level,
            int score,
            String recommendation,
            String estimatedLevel,
            String dateLabel,
            String status
    ) {}

    public record RubricItemDto(
            String name,
            int score,
            int maxScore,
            String comment
    ) {}

    public record KnowledgeGapDto(
            String topic,
            String advice,
            String lessonSlug
    ) {}

    public record WeakFlashcardDto(
            String id,
            String lessonSlug,
            String frontQuestion,
            String backAnswer,
            String nextReviewDate,
            int intervalDays
    ) {}

    public record QuestionAnalysisDto(
            int turnNumber,
            String phase,
            String questionPrompt,
            String candidateSummary,
            int score,
            int maxScore,
            String strength,
            String improvement
    ) {}

    public record FlashcardSyncResponseDto(
            String sessionId,
            int syncedCount
    ) {}

    public record LevelGapDto(
            String skillArea,
            int actualScore,
            int targetScore,
            String currentBand,
            String recommendation,
            String lessonSlug
    ) {}

    public record ArchetypeFitDto(
            String id,
            String name,
            int fitScore,
            String tier,
            String reason
    ) {}

    public record CompanyFitDto(
            String profileId,
            String companyName,
            String positionTitle,
            String targetLevel,
            int fitScore,
            String tier,
            String matchedStack,
            String linkedChallengeBankId,
            String reason
    ) {}

    public record CareerFitAssessmentDto(
            String estimatedLevel,
            int levelConfidence,
            String targetLevel,
            String targetComparison,
            boolean companyFitHidden,
            String privacyNote,
            List<LevelGapDto> levelGaps,
            List<ArchetypeFitDto> archetypeFits,
            List<CompanyFitDto> companyFits,
            String aiExplanation
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record InterviewScorecardDto(
            String sessionId,
            int overallScore,
            String recommendation,
            List<RubricItemDto> rubric,
            List<KnowledgeGapDto> knowledgeGaps,
            List<WeakFlashcardDto> weakFlashcards,
            List<QuestionAnalysisDto> questionAnalyses,
            CareerFitAssessmentDto careerFit,
            String completedAt
    ) {}

    public record CareerReadinessDto(
            String estimatedLevel,
            int levelConfidence,
            int weightedScore,
            int evaluatedSessions,
            String targetComparison,
            List<LevelGapDto> levelGaps,
            List<ArchetypeFitDto> archetypeFits,
            List<CompanyFitDto> companyFits,
            String aiExplanation,
            String updatedAt
    ) {}
}
