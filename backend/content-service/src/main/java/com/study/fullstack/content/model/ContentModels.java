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

    public record CourseSummaryDto(
            String id,
            String trackSlug,
            String slug,
            String category,
            String title,
            String level,
            String summary,
            String targetRole,
            String primaryLanguage,
            String targetCompany,
            int estimatedHours,
            String linkedQuestionBankId,
            List<String> tags,
            int lessonCount,
            int orderIndex
    ) {}

    public record LessonSummaryDto(
            String id,
            String slug,
            String moduleTitle,
            String title,
            int durationMinutes,
            String videoStatus,
            String labEnvironment,
            int orderIndex
    ) {}

    public record CourseDetailDto(
            String id,
            String trackSlug,
            String slug,
            String category,
            String title,
            String level,
            String summary,
            String targetRole,
            String primaryLanguage,
            String targetCompany,
            int estimatedHours,
            String linkedQuestionBankId,
            List<String> tags,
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
            List<QuizQuestionDto> quizzes
    ) {}

    public record KnowledgeSyncRequest(
            String githubRepoUrl,
            String branch,
            String folderPath
    ) {}

    public record KnowledgeSyncResponse(
            String source,
            int syncedDocuments,
            List<String> importedTitles,
            String syncedAt
    ) {}
}

