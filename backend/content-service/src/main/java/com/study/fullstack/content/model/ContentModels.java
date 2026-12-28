package com.study.fullstack.content.model;

import java.util.List;
import java.util.Map;

public final class ContentModels {
    private ContentModels() {}

    public record TrackDto(
            String id,
            String slug,
            String title,
            String description,
            int courseCount,
            int orderIndex
    ) {}

    public record ExerciseVerificationRuleDto(
            String label,
            String type,
            String pattern,
            String command
    ) {}

    public record LessonExerciseDto(
            String id,
            String lessonSlug,
            int sortOrder,
            String title,
            String summary,
            String executionMode,
            int judge0LanguageId,
            String languageLabel,
            int durationMinutes,
            List<String> checklist,
            Map<String, String> starterFiles,
            List<ExerciseVerificationRuleDto> verificationRules,
            List<String> linuxCommands,
            String sampleStdin,
            String expectedOutput
    ) {}

    public record LessonSummaryDto(
            String id,
            String slug,
            String moduleTitle,
            String title,
            int durationMinutes,
            String videoStatus,
            String labEnvironment,
            int orderIndex,
            List<LessonExerciseDto> exercises
    ) {}

    public record CourseSummaryDto(
            String id,
            String trackSlug,
            String slug,
            String category,
            String visibility,
            String title,
            String level,
            String summary,
            String targetRole,
            String primaryLanguage,
            String targetCompany,
            int estimatedHours,
            String linkedQuestionBankId,
            List<String> tags,
            List<String> outcomes,
            List<LessonSummaryDto> lessons,
            int lessonCount,
            int orderIndex
    ) {}

    public record CourseDetailDto(
            String id,
            String trackSlug,
            String slug,
            String category,
            String visibility,
            String title,
            String level,
            String summary,
            String targetRole,
            String primaryLanguage,
            String targetCompany,
            int estimatedHours,
            String linkedQuestionBankId,
            List<String> tags,
            List<String> outcomes,
            List<LessonSummaryDto> lessons
    ) {}

    public record QuizQuestionDto(
            String id,
            String question,
            List<String> options,
            int correctIndex,
            String explanation
    ) {}

    public record LessonDetailDto(
            String id,
            String courseSlug,
            String moduleTitle,
            String slug,
            String title,
            int durationMinutes,
            String videoStatus,
            String videoUrl,
            String sourcePath,
            String readingMarkdown,
            String labEnvironment,
            List<String> labChecklist,
            Map<String, String> starterFiles,
            List<QuizQuestionDto> quizzes,
            List<LessonExerciseDto> exercises
    ) {}

    public record KnowledgeSyncRequest(
            String githubRepoUrl,
            String branch,
            String folderPath,
            Boolean forceReindex
    ) {
        public KnowledgeSyncRequest(String githubRepoUrl, String branch, String folderPath) {
            this(githubRepoUrl, branch, folderPath, false);
        }
    }

    public record SyncDocumentStatusDto(
            String lessonSlug,
            String sourcePath,
            String format,
            String contentHash,
            String contentSource,
            String title,
            int chunkCount,
            String lastCommitSha,
            String lastSyncedAt
    ) {}

    public record SyncLogDto(
            String id,
            String triggerSource,
            String commitSha,
            String sourceLabel,
            int addedCount,
            int updatedCount,
            int unchangedCount,
            int skippedAdminManagedCount,
            int indexedChunks,
            String syncedAt
    ) {}

    public record SyncHistoryResponse(
            List<SyncLogDto> logs,
            List<SyncDocumentStatusDto> documents,
            int totalDocuments,
            int totalChunks
    ) {}

    public record KnowledgeSyncResponse(
            String source,
            String triggerSource,
            String commitSha,
            int syncedDocuments,
            int addedCount,
            int updatedCount,
            int unchangedCount,
            int skippedAdminManagedCount,
            int indexedChunks,
            List<String> importedTitles,
            List<SyncDocumentStatusDto> documents,
            String syncedAt
    ) {}

    public record KnowledgeSearchHitDto(
            String chunkId,
            String lessonSlug,
            String courseSlug,
            String lessonTitle,
            String sectionHeading,
            String sourcePath,
            String snippet,
            double score,
            double fullTextScore,
            double semanticScore,
            String matchType
    ) {}

    public record KnowledgeSearchResponse(
            String query,
            String mode,
            String engine,
            int totalChunksIndexed,
            List<KnowledgeSearchHitDto> hits
    ) {}

    public record GitHubWebhookAckDto(
            String event,
            boolean accepted,
            String message,
            String commitSha,
            KnowledgeSyncResponse syncResult
    ) {}
}
