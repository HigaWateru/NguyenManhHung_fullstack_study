package com.study.fullstack.sandbox.model;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class SandboxModels {
    private SandboxModels() {}

    public record CreateSandboxRequest(
            String lessonSlug,
            String environment,
            Map<String, String> starterFiles,
            String exerciseId,
            String executionMode
    ) {}

    public record SandboxSessionDto(
            String sandboxId,
            String lessonSlug,
            String exerciseId,
            String environment,
            String executionMode,
            String status,
            String workingDirectory,
            Map<String, String> files,
            Instant createdAt
    ) {}

    public record UpdateFileRequest(
            String path,
            String content
    ) {}

    public record VerificationRulePayload(
            String label,
            String type,
            String pattern,
            String command
    ) {}

    public record Judge0RunRequest(
            String exerciseId,
            String activeFile,
            Integer languageId,
            String stdin,
            Map<String, String> files,
            List<String> checklist,
            List<VerificationRulePayload> verificationRules,
            String expectedOutput
    ) {}

    public record Judge0RunResponse(
            String executionId,
            String engineMode,
            int languageId,
            int statusId,
            String statusLabel,
            int timeMs,
            int memoryKb,
            String stdout,
            String stderr,
            String compileOutput,
            int passedCases,
            int totalCases,
            SubmissionResultDto submission,
            Instant executedAt
    ) {}

    public record TerminalCommandRequest(
            String command,
            String exerciseId,
            List<String> checklist,
            List<VerificationRulePayload> verificationRules,
            Integer languageId,
            String activeFile,
            String stdin,
            String expectedOutput,
            Map<String, String> files
    ) {}

    public record TerminalCommandResponse(
            String command,
            String output,
            int exitCode,
            String cwd,
            String engineMode,
            Map<String, String> updatedFiles,
            SubmissionResultDto submission,
            Judge0RunResponse judge0Report,
            Instant executedAt
    ) {}

    public record TestCaseResultDto(
            String name,
            boolean passed,
            String message
    ) {}

    public record SubmissionResultDto(
            String submissionId,
            String sandboxId,
            String lessonSlug,
            boolean allPassed,
            int score,
            List<TestCaseResultDto> testResults,
            String terminalSummary,
            Instant submittedAt
    ) {}

    public record SandboxExecutionHistoryDto(
            String executionId,
            String sandboxId,
            String exerciseId,
            String engineMode,
            int languageId,
            int statusId,
            String statusLabel,
            int timeMs,
            int memoryKb,
            int passedCases,
            int totalCases,
            String stdout,
            String stderr,
            String compileOutput,
            Instant executedAt
    ) {}

    public record SandboxRuntimeStatusDto(
            boolean judge0Reachable,
            String judge0BaseUrl,
            String linuxTerminalMode,
            List<String> supportedEngines,
            boolean localJdk21Available,
            boolean sysboxPtyAvailable,
            String sysboxRuntime,
            int idleTimeoutMinutes,
            int activeSessionsCount
    ) {
        public SandboxRuntimeStatusDto(
                boolean judge0Reachable,
                String judge0BaseUrl,
                String linuxTerminalMode,
                List<String> supportedEngines
        ) {
            this(judge0Reachable, judge0BaseUrl, linuxTerminalMode, supportedEngines, false, false, "sysbox-runc", 20, 0);
        }
    }

    public record BatchTestCaseInput(
            String name,
            String stdin,
            String expectedOutput
    ) {}

    public record Judge0BatchRunRequest(
            String exerciseId,
            String activeFile,
            Integer languageId,
            Map<String, String> files,
            List<BatchTestCaseInput> testCases
    ) {}

    public record Judge0BatchCaseResult(
            String name,
            int statusId,
            String statusLabel,
            boolean passed,
            String stdout,
            String expectedOutput,
            String stderr,
            int timeMs
    ) {}

    public record Judge0BatchRunResponse(
            String executionId,
            String engineMode,
            int languageId,
            int passedCases,
            int totalCases,
            int score,
            List<Judge0BatchCaseResult> cases,
            Instant executedAt
    ) {}

    public record Judge0CallbackPayload(
            String token,
            String executionId,
            Integer statusId,
            String statusDescription,
            String stdout,
            String stderr,
            String compileOutput,
            String time,
            Integer memory
    ) {}

    public record DevOpsVerifyRequest(
            String exerciseId,
            List<String> checklist,
            List<VerificationRulePayload> verificationRules,
            Map<String, String> files
    ) {}
}
