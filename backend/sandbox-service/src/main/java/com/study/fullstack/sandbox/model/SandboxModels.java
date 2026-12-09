package com.study.fullstack.sandbox.model;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class SandboxModels {
    private SandboxModels() {}

    public record CreateSandboxRequest(
            String lessonSlug,
            String environment,
            Map<String, String> starterFiles
    ) {}

    public record SandboxSessionDto(
            String sandboxId,
            String lessonSlug,
            String environment,
            String status,
            String workingDirectory,
            Map<String, String> files,
            Instant createdAt
    ) {}

    public record UpdateFileRequest(
            String path,
            String content
    ) {}

    public record TerminalCommandRequest(
            String command
    ) {}

    public record TerminalCommandResponse(
            String command,
            String output,
            int exitCode,
            String cwd,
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
}

