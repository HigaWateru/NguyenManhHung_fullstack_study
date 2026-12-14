package com.study.fullstack.content.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.DynamicUpdate;

/**
 * Thực thể lưu bài tập thực hành gắn với từng bài học trong Knowledge Base.
 * Hỗ trợ cả chế độ biên dịch Judge0 CE và Linux DevOps Terminal Verification.
 */
@Entity
@Table(name = "lesson_exercises", schema = "content")
@DynamicUpdate
public class LessonExerciseEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "lesson_id", length = 64)
    private String lessonId;

    @Column(name = "lesson_slug", nullable = false, length = 150)
    private String lessonSlug;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 1;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String summary;

    @Column(name = "execution_mode", nullable = false, length = 40)
    private String executionMode = "JUDGE0_EXECUTION";

    @Column(name = "judge0_language_id", nullable = false)
    private int judge0LanguageId = 91;

    @Column(name = "language_label", nullable = false, length = 64)
    private String languageLabel = "Java 21";

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes = 20;

    @Column(name = "checklist_json", columnDefinition = "TEXT")
    private String checklistJson;

    @Column(name = "starter_files_json", columnDefinition = "TEXT")
    private String starterFilesJson;

    @Column(name = "verification_rules_json", columnDefinition = "TEXT")
    private String verificationRulesJson;

    @Column(name = "linux_commands_json", columnDefinition = "TEXT")
    private String linuxCommandsJson;

    @Column(name = "sample_stdin", columnDefinition = "TEXT")
    private String sampleStdin;

    @Column(name = "expected_output", columnDefinition = "TEXT")
    private String expectedOutput;

    public LessonExerciseEntity() {
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getLessonId() {
        return lessonId;
    }

    public void setLessonId(String lessonId) {
        this.lessonId = lessonId;
    }

    public String getLessonSlug() {
        return lessonSlug;
    }

    public void setLessonSlug(String lessonSlug) {
        this.lessonSlug = lessonSlug;
    }

    public int getSortOrder() {
        return sortOrder;
    }

    public void setSortOrder(int sortOrder) {
        this.sortOrder = sortOrder;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getExecutionMode() {
        return executionMode;
    }

    public void setExecutionMode(String executionMode) {
        this.executionMode = executionMode;
    }

    public int getJudge0LanguageId() {
        return judge0LanguageId;
    }

    public void setJudge0LanguageId(int judge0LanguageId) {
        this.judge0LanguageId = judge0LanguageId;
    }

    public String getLanguageLabel() {
        return languageLabel;
    }

    public void setLanguageLabel(String languageLabel) {
        this.languageLabel = languageLabel;
    }

    public int getDurationMinutes() {
        return durationMinutes;
    }

    public void setDurationMinutes(int durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    public String getChecklistJson() {
        return checklistJson;
    }

    public void setChecklistJson(String checklistJson) {
        this.checklistJson = checklistJson;
    }

    public String getStarterFilesJson() {
        return starterFilesJson;
    }

    public void setStarterFilesJson(String starterFilesJson) {
        this.starterFilesJson = starterFilesJson;
    }

    public String getVerificationRulesJson() {
        return verificationRulesJson;
    }

    public void setVerificationRulesJson(String verificationRulesJson) {
        this.verificationRulesJson = verificationRulesJson;
    }

    public String getLinuxCommandsJson() {
        return linuxCommandsJson;
    }

    public void setLinuxCommandsJson(String linuxCommandsJson) {
        this.linuxCommandsJson = linuxCommandsJson;
    }

    public String getSampleStdin() {
        return sampleStdin;
    }

    public void setSampleStdin(String sampleStdin) {
        this.sampleStdin = sampleStdin;
    }

    public String getExpectedOutput() {
        return expectedOutput;
    }

    public void setExpectedOutput(String expectedOutput) {
        this.expectedOutput = expectedOutput;
    }
}
