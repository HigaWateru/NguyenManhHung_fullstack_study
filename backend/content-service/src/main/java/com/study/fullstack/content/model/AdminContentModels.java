package com.study.fullstack.content.model;

import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.Map;

public final class AdminContentModels {

    private AdminContentModels() {
    }

    public record AdminCourseCurriculumItemDto(
            String lessonId,
            String lessonSlug,
            String lessonTitle,
            String chapterTitle,
            int sortOrder
    ) {
    }

    public record AdminCourseDto(
            String id,
            String slug,
            String title,
            String summary,
            String category,
            String visibility,
            String targetRole,
            String primaryLanguage,
            String targetCompany,
            String level,
            int estimatedHours,
            String publishStatus,
            String reviewStatus,
            String reviewedReason,
            List<String> outcomes,
            List<AdminCourseCurriculumItemDto> curriculum,
            String updatedAt
    ) {
    }

    public record ReviewCompanyCourseRequest(
            @NotBlank(message = "Quyết định phê duyệt không được để trống.") String status,
            @NotBlank(message = "Lý do phê duyệt hoặc từ chối không được để trống.") String reason
    ) {
    }

    public record AdminCourseUpsertRequest(
            String id,
            @NotBlank(message = "Slug khóa ôn không được để trống.") String slug,
            @NotBlank(message = "Tiêu đề khóa ôn không được để trống.") String title,
            String summary,
            String category,
            String visibility,
            String targetRole,
            String primaryLanguage,
            String targetCompany,
            String level,
            Integer estimatedHours,
            String publishStatus,
            List<String> outcomes,
            List<AdminCourseCurriculumItemDto> curriculum
    ) {
    }

    public record ChangePublishStatusRequest(
            @NotBlank(message = "Trạng thái xuất bản không được để trống.") String publishStatus
    ) {
    }

    public record AdminCourseMutationResult(
            Map<String, Object> beforeSnapshot,
            Map<String, Object> afterSnapshot,
            AdminCourseDto course
    ) {
    }

    public record AdminExerciseDto(
            String id,
            String title,
            String prompt,
            String engine,
            Integer judge0LanguageId,
            Map<String, String> starterFiles,
            List<String> checklist,
            String verificationCommand
    ) {
    }

    public record AdminQuizQuestionDto(
            String id,
            String question,
            List<String> options,
            int correctIndex,
            String explanation
    ) {
    }

    public record AdminLessonDto(
            String id,
            String slug,
            String trackLabel,
            String title,
            String contentSource,
            String sourceFilePath,
            String markdownContent,
            String originalKbMarkdown,
            String videoStatus,
            String videoUrl,
            List<AdminExerciseDto> exercises,
            List<AdminQuizQuestionDto> quizzes,
            List<String> linkedCourseIds,
            String updatedAt
    ) {
    }

    public record AdminLessonUpsertRequest(
            String id,
            @NotBlank(message = "Slug bài học không được để trống.") String slug,
            String trackLabel,
            @NotBlank(message = "Tiêu đề bài học không được để trống.") String title,
            String sourceFilePath,
            String markdownContent,
            String originalKbMarkdown,
            String videoStatus,
            String videoUrl,
            List<AdminExerciseDto> exercises,
            List<AdminQuizQuestionDto> quizzes,
            List<String> linkedCourseIds
    ) {
    }

    public record AdminLessonMutationResult(
            Map<String, Object> beforeSnapshot,
            Map<String, Object> afterSnapshot,
            AdminLessonDto lesson
    ) {
    }
}
