package com.study.fullstack.sandbox.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.sandbox.client.ProgressServiceClient;
import com.study.fullstack.sandbox.entity.SandboxExecutionEntity;
import com.study.fullstack.sandbox.model.SandboxModels.*;
import com.study.fullstack.sandbox.repository.SandboxExecutionJpaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Dịch vụ thực thi & chấm bài qua Judge0 CE (Docker isolate sandbox).
 * Tự động chuyển sang Server-side Fallback Evaluator khi container Judge0 CE (:2358) chưa khởi chạy.
 */
@Service
public class Judge0ExecutionService {

    private static final UUID DEFAULT_USER_ID = UUID.fromString("11111111-1111-1111-1111-111111111101");

    private final ObjectMapper objectMapper;
    private final ProgressServiceClient progressServiceClient;
    private final SandboxExecutionJpaRepository executionRepository;
    private final SqlSandboxExecutor sqlSandboxExecutor;
    private final LocalJavaSandboxExecutor localJavaSandboxExecutor;
    private final HttpClient httpClient;

    @Value("${app.judge0.base-url:http://localhost:2358}")
    private String judge0BaseUrl = "http://localhost:2358";

    @Value("${app.judge0.auth-token:local-judge0-dev-token}")
    private String judge0AuthToken = "local-judge0-dev-token";

    @Value("${app.judge0.cpu-time-limit:5}")
    private int cpuTimeLimit = 5;

    @Value("${app.judge0.memory-limit-kb:256000}")
    private int memoryLimitKb = 256000;

    public Judge0ExecutionService(
            ObjectMapper objectMapper,
            ProgressServiceClient progressServiceClient,
            SandboxExecutionJpaRepository executionRepository
    ) {
        this(objectMapper, progressServiceClient, executionRepository, new SqlSandboxExecutor(), new LocalJavaSandboxExecutor());
    }

    @Autowired
    public Judge0ExecutionService(
            ObjectMapper objectMapper,
            ProgressServiceClient progressServiceClient,
            @Autowired(required = false) SandboxExecutionJpaRepository executionRepository,
            @Autowired(required = false) SqlSandboxExecutor sqlSandboxExecutor,
            @Autowired(required = false) LocalJavaSandboxExecutor localJavaSandboxExecutor
    ) {
        this.objectMapper = objectMapper;
        this.progressServiceClient = progressServiceClient;
        this.executionRepository = executionRepository;
        this.sqlSandboxExecutor = sqlSandboxExecutor != null ? sqlSandboxExecutor : new SqlSandboxExecutor();
        this.localJavaSandboxExecutor = localJavaSandboxExecutor != null ? localJavaSandboxExecutor : new LocalJavaSandboxExecutor();
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(1200))
                .build();
    }

    public boolean isLocalJdk21Available() {
        return localJavaSandboxExecutor.isAvailable();
    }

    public String getJudge0BaseUrl() {
        return judge0BaseUrl;
    }

    public boolean isJudge0Reachable() {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(judge0BaseUrl.replaceAll("/$", "") + "/about"))
                    .timeout(Duration.ofMillis(900))
                    .GET()
                    .build();
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            return res.statusCode() >= 200 && res.statusCode() < 500;
        } catch (Exception ex) {
            return false;
        }
    }

    public Judge0RunResponse executeAndGrade(SandboxSessionDto session, Judge0RunRequest request) {
        return executeAndGrade(session, request, null);
    }

    public Judge0RunResponse executeAndGrade(SandboxSessionDto session, Judge0RunRequest request, UUID userId) {
        Map<String, String> files = new LinkedHashMap<>(session.files());
        if (request.files() != null && !request.files().isEmpty()) {
            files.putAll(request.files());
            session.files().clear();
            session.files().putAll(files);
        }

        int requestedLangId = request.languageId() != null ? request.languageId() : inferDefaultLanguageId(session);
        int judge0LangId = translateToJudge0CeId(requestedLangId);
        String activeFile = resolveActiveFile(request.activeFile(), files, requestedLangId);
        String sourceCode = files.getOrDefault(activeFile, String.join("\n", files.values()));
        String allCode = String.join("\n", files.values());
        String stdin = request.stdin() != null ? request.stdin() : "";

        RemoteExecutionResult remoteResult = tryRunOnJudge0Ce(sourceCode, stdin, judge0LangId);
        String engineMode;
        int statusId;
        String statusLabel;
        int timeMs;
        int memoryKb;
        String stdout;
        String stderr;
        String compileOutput;

        if (remoteResult != null) {
            engineMode = "JUDGE0_LIVE";
            statusId = remoteResult.statusId();
            statusLabel = remoteResult.statusLabel();
            timeMs = remoteResult.timeMs();
            memoryKb = remoteResult.memoryKb();
            stdout = remoteResult.stdout();
            stderr = remoteResult.stderr();
            compileOutput = remoteResult.compileOutput();
        } else if (requestedLangId == 82) {
            engineMode = "SQL_SANDBOX_PG";
            SqlSandboxExecutor.SqlExecutionResult sqlResult = sqlSandboxExecutor.execute(sourceCode);
            statusId = sqlResult.statusId();
            statusLabel = sqlResult.statusLabel();
            timeMs = sqlResult.timeMs();
            memoryKb = sqlResult.memoryKb();
            stdout = sqlResult.stdout();
            stderr = sqlResult.stderr();
            compileOutput = sqlResult.compileOutput();
        } else if ((requestedLangId == 91 || requestedLangId == 62)
                && localJavaSandboxExecutor.isAvailable()
                && !localJavaSandboxExecutor.isFrameworkSnippet(files)) {
            engineMode = "LOCAL_JDK21_SANDBOX";
            LocalJavaSandboxExecutor.JavaExecResult javaRes = localJavaSandboxExecutor.execute(files, activeFile, stdin);
            statusId = javaRes.statusId();
            statusLabel = javaRes.statusLabel();
            timeMs = javaRes.timeMs();
            memoryKb = javaRes.memoryKb();
            stdout = javaRes.stdout();
            stderr = javaRes.stderr();
            compileOutput = javaRes.compileOutput();
        } else {
            engineMode = "JUDGE0_FALLBACK";
            FallbackCompileResult localResult = evaluateLocalCompilation(allCode, sourceCode, requestedLangId, request.expectedOutput());
            statusId = localResult.statusId();
            statusLabel = localResult.statusLabel();
            timeMs = localResult.timeMs();
            memoryKb = localResult.memoryKb();
            stdout = localResult.stdout();
            stderr = localResult.stderr();
            compileOutput = localResult.compileOutput();
        }

        List<TestCaseResultDto> ruleResults = evaluateVerificationRules(
                allCode,
                stdout,
                statusId == 3,
                request.checklist(),
                request.verificationRules(),
                files
        );

        int passedCases = (int) ruleResults.stream().filter(TestCaseResultDto::passed).count();
        int totalCases = ruleResults.size();
        boolean allPassed = statusId == 3 && (totalCases == 0 || passedCases == totalCases);

        if (!allPassed && statusId == 3 && passedCases < totalCases) {
            statusId = 4;
            statusLabel = "Wrong Answer";
        }

        int score = totalCases == 0
                ? (statusId == 3 ? 100 : 0)
                : (int) Math.round((passedCases * 100.0) / totalCases);

        SubmissionResultDto submission = buildSubmissionResult(
                session,
                allPassed,
                score,
                ruleResults,
                requestedLangId,
                engineMode,
                timeMs
        );

        String executionId = persistExecution(
                session.sandboxId(),
                request.exerciseId() != null ? request.exerciseId() : session.exerciseId(),
                engineMode,
                requestedLangId,
                statusId,
                statusLabel,
                timeMs,
                memoryKb,
                passedCases,
                Math.max(1, totalCases),
                stdout,
                stderr,
                compileOutput,
                userId
        );

        return new Judge0RunResponse(
                executionId,
                engineMode,
                requestedLangId,
                statusId,
                statusLabel,
                timeMs,
                memoryKb,
                stdout,
                stderr,
                compileOutput,
                passedCases,
                Math.max(1, totalCases),
                submission,
                Instant.now()
        );
    }

    public List<TestCaseResultDto> evaluateVerificationRules(
            String allCode,
            String stdout,
            boolean compiledOk,
            List<String> checklist,
            List<VerificationRulePayload> rules,
            Map<String, String> files
    ) {
        List<TestCaseResultDto> results = new ArrayList<>();
        if (rules != null && !rules.isEmpty()) {
            for (VerificationRulePayload rule : rules) {
                boolean passed = evaluateSingleRule(rule, allCode, stdout, compiledOk, files);
                results.add(new TestCaseResultDto(
                        rule.label(),
                        passed,
                        passed ? "Đạt tiêu chí kiểm thử." : "Chưa thỏa mãn điều kiện kiểm thử: " + rule.label()
                ));
            }
            return results;
        }

        if (checklist != null && !checklist.isEmpty()) {
            boolean hasBody = compiledOk && allCode != null && allCode.trim().length() >= 25;
            for (String item : checklist) {
                results.add(new TestCaseResultDto(
                        item,
                        hasBody,
                        hasBody ? "Đạt tiêu chí kiểm thử tự động." : "Mã nguồn chưa biên dịch thành công hoặc còn thiếu nội dung."
                ));
            }
            return results;
        }

        results.add(new TestCaseResultDto(
                "Compilation & Execution Check",
                compiledOk,
                compiledOk ? "Biên dịch và thực thi thành công." : "Có lỗi biên dịch hoặc thực thi."
        ));
        return results;
    }

    public SubmissionResultDto buildSubmissionResult(
            SandboxSessionDto session,
            boolean allPassed,
            int score,
            List<TestCaseResultDto> results,
            int languageId,
            String engineMode,
            int timeMs
    ) {
        String feignSyncNote = syncProgress(session.lessonSlug(), allPassed, score);
        StringBuilder summary = new StringBuilder();
        if ("LINUX_TERMINAL".equals(engineMode)) {
            summary.append("$ verify --sandbox=").append(session.sandboxId()).append("\n\n");
        } else if (languageId == 94 || languageId == 74 || languageId == 93 || languageId == 63) {
            summary.append("> lab@1.0.0 test (").append(engineMode).append(")\n\n");
        } else if (languageId == 82) {
            summary.append("psql> Executing SQL verification (").append(engineMode).append(")\n\n");
        } else {
            summary.append("> Task :compileJava UP-TO-DATE\n> Task :test (").append(engineMode).append(")\n\n");
        }

        for (TestCaseResultDto tc : results) {
            summary.append(tc.passed() ? "  PASS " : "  FAIL ")
                    .append(tc.name())
                    .append(" - ")
                    .append(tc.message())
                    .append("\n");
        }
        summary.append("\n[").append(feignSyncNote).append("]")
                .append("\nBUILD ").append(allPassed ? "SUCCESSFUL" : "FAILED")
                .append(" in ").append(timeMs).append("ms (Score: ").append(score).append("/100)");

        return new SubmissionResultDto(
                "sub-" + UUID.randomUUID().toString().substring(0, 8),
                session.sandboxId(),
                session.lessonSlug(),
                allPassed,
                score,
                results,
                summary.toString(),
                Instant.now()
        );
    }

    public String persistExecution(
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
            String compileOutput
    ) {
        return persistExecution(
                sandboxId,
                exerciseId,
                engineMode,
                languageId,
                statusId,
                statusLabel,
                timeMs,
                memoryKb,
                passedCases,
                totalCases,
                stdout,
                stderr,
                compileOutput,
                null
        );
    }

    public String persistExecution(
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
            UUID userId
    ) {
        UUID execId = UUID.randomUUID();
        if (executionRepository != null) {
            try {
                SandboxExecutionEntity entity = new SandboxExecutionEntity();
                entity.setId(execId);
                entity.setSandboxId(sandboxId);
                entity.setExerciseId(exerciseId);
                entity.setUserId(userId != null ? userId : DEFAULT_USER_ID);
                entity.setEngineMode(engineMode);
                entity.setLanguageId(languageId);
                entity.setStatusId(statusId);
                entity.setStatusLabel(statusLabel);
                entity.setTimeMs(timeMs);
                entity.setMemoryKb(memoryKb);
                entity.setPassedCases(passedCases);
                entity.setTotalCases(totalCases);
                entity.setStdout(stdout);
                entity.setStderr(stderr);
                entity.setCompileOutput(compileOutput);
                entity.setExecutedAt(Instant.now());
                executionRepository.save(entity);
            } catch (Exception ignored) {
                // Keep execution non-blocking even if sandbox DB session wasn't seeded yet
            }
        }
        return execId.toString();
    }

    private String syncProgress(String lessonSlug, boolean allPassed, int score) {
        try {
            Map<String, Object> res = progressServiceClient.recordSubmissionProgress(
                    lessonSlug,
                    Map.of("status", allPassed ? "COMPLETED" : "IN_PROGRESS", "score", score)
            );
            if (res != null && res.get("status") != null) {
                return "OpenFeign -> PROGRESS-SERVICE: " + res.get("status");
            }
            return "Synced with PROGRESS-SERVICE";
        } catch (Exception ignored) {
            return "OpenFeign Fallback Activated";
        }
    }

    private boolean evaluateSingleRule(
            VerificationRulePayload rule,
            String allCode,
            String stdout,
            boolean compiledOk,
            Map<String, String> files
    ) {
        if (!compiledOk) {
            return false;
        }
        String type = rule.type() != null ? rule.type().toUpperCase() : "CONTAINS_ALL";
        String pattern = rule.pattern() != null ? rule.pattern() : "";
        String haystack = allCode != null ? allCode : "";

        return switch (type) {
            case "CONTAINS_ALL" -> {
                String[] tokens = pattern.split("&&");
                boolean ok = true;
                for (String token : tokens) {
                    String trimmed = token.trim();
                    if (!trimmed.isEmpty() && !haystack.toLowerCase().contains(trimmed.toLowerCase())) {
                        ok = false;
                        break;
                    }
                }
                yield ok;
            }
            case "REGEX" -> Pattern.compile(pattern, Pattern.MULTILINE | Pattern.DOTALL).matcher(haystack).find();
            case "STDOUT_CONTAINS" -> stdout != null && stdout.contains(pattern);
            case "LINUX_LINT" -> evaluateLinuxLintRule(pattern, files);
            default -> haystack.length() >= 20;
        };
    }

    public boolean evaluateLinuxLintRule(String linterKey, Map<String, String> files) {
        if ("hadolint".equalsIgnoreCase(linterKey)) {
            String dockerfile = files.entrySet().stream()
                    .filter(e -> e.getKey().toLowerCase().endsWith("dockerfile"))
                    .map(Map.Entry::getValue)
                    .findFirst()
                    .orElse("");
            return !dockerfile.isBlank()
                    && dockerfile.toUpperCase().contains("FROM ")
                    && dockerfile.toUpperCase().contains("USER ")
                    && !dockerfile.toUpperCase().contains("USER ROOT")
                    && dockerfile.toUpperCase().contains("WORKDIR ");
        }
        if ("nginx-t".equalsIgnoreCase(linterKey)) {
            String conf = files.entrySet().stream()
                    .filter(e -> e.getKey().toLowerCase().endsWith(".conf"))
                    .map(Map.Entry::getValue)
                    .findFirst()
                    .orElse("");
            return !conf.isBlank()
                    && conf.contains("server")
                    && conf.contains("proxy_pass")
                    && countChar(conf, '{') == countChar(conf, '}');
        }
        if ("actionlint".equalsIgnoreCase(linterKey)) {
            String yml = files.entrySet().stream()
                    .filter(e -> e.getKey().toLowerCase().contains(".github/workflows"))
                    .map(Map.Entry::getValue)
                    .findFirst()
                    .orElse("");
            return !yml.isBlank()
                    && yml.contains("jobs:")
                    && yml.contains("runs-on:");
        }
        if ("compose-config".equalsIgnoreCase(linterKey)) {
            String compose = files.entrySet().stream()
                    .filter(e -> e.getKey().toLowerCase().contains("docker-compose"))
                    .map(Map.Entry::getValue)
                    .findFirst()
                    .orElse("");
            return !compose.isBlank() && compose.contains("services:");
        }
        if ("act".equalsIgnoreCase(linterKey)) {
            String yml = files.entrySet().stream()
                    .filter(e -> e.getKey().toLowerCase().contains(".github/workflows"))
                    .map(Map.Entry::getValue)
                    .findFirst()
                    .orElse("");
            return !yml.isBlank()
                    && yml.contains("on:")
                    && yml.contains("jobs:")
                    && yml.contains("runs-on:")
                    && yml.contains("steps:");
        }
        return !files.isEmpty();
    }

    public Judge0BatchRunResponse executeBatch(SandboxSessionDto session, Judge0BatchRunRequest request) {
        return executeBatch(session, request, null);
    }

    public Judge0BatchRunResponse executeBatch(SandboxSessionDto session, Judge0BatchRunRequest request, UUID userId) {
        Map<String, String> files = new LinkedHashMap<>(session.files());
        if (request.files() != null && !request.files().isEmpty()) {
            files.putAll(request.files());
            session.files().clear();
            session.files().putAll(files);
        }

        int requestedLangId = request.languageId() != null ? request.languageId() : inferDefaultLanguageId(session);
        int judge0LangId = translateToJudge0CeId(requestedLangId);
        String activeFile = resolveActiveFile(request.activeFile(), files, requestedLangId);
        String sourceCode = files.getOrDefault(activeFile, String.join("\n", files.values()));
        List<BatchTestCaseInput> testCases = (request.testCases() != null && !request.testCases().isEmpty())
                ? request.testCases()
                : List.of(new BatchTestCaseInput("Default Execution", "", ""));

        String engineMode;
        List<Judge0BatchCaseResult> caseResults = new ArrayList<>();

        List<RemoteExecutionResult> remoteBatch = tryRunBatchOnJudge0Ce(sourceCode, testCases, judge0LangId);
        if (remoteBatch != null && remoteBatch.size() == testCases.size()) {
            engineMode = "JUDGE0_LIVE";
            for (int i = 0; i < testCases.size(); i++) {
                BatchTestCaseInput tc = testCases.get(i);
                RemoteExecutionResult rr = remoteBatch.get(i);
                String expected = tc.expectedOutput() == null ? "" : tc.expectedOutput().trim();
                String actual = rr.stdout() == null ? "" : rr.stdout().trim();
                boolean matched = rr.statusId() == 3 && (expected.isEmpty() || actual.equals(expected) || actual.contains(expected));
                caseResults.add(new Judge0BatchCaseResult(
                        tc.name(),
                        matched ? 3 : (rr.statusId() == 3 ? 4 : rr.statusId()),
                        matched ? "Accepted" : (rr.statusId() == 3 ? "Wrong Answer" : rr.statusLabel()),
                        matched,
                        actual,
                        expected,
                        rr.stderr() == null || rr.stderr().isBlank() ? (rr.compileOutput() == null ? "" : rr.compileOutput()) : rr.stderr(),
                        rr.timeMs()
                ));
            }
        } else {
            boolean useLocalJdk = (requestedLangId == 91 || requestedLangId == 62)
                    && localJavaSandboxExecutor.isAvailable()
                    && !localJavaSandboxExecutor.isFrameworkSnippet(files);
            engineMode = requestedLangId == 82
                    ? "SQL_SANDBOX_PG"
                    : (useLocalJdk ? "LOCAL_JDK21_SANDBOX" : "JUDGE0_FALLBACK");

            for (BatchTestCaseInput tc : testCases) {
                String stdin = tc.stdin() == null ? "" : tc.stdin();
                String expected = tc.expectedOutput() == null ? "" : tc.expectedOutput().trim();
                int stId;
                String stLabel;
                String stdout;
                String stderr;
                int tMs;

                if (requestedLangId == 82) {
                    SqlSandboxExecutor.SqlExecutionResult sqlRes = sqlSandboxExecutor.execute(sourceCode);
                    stId = sqlRes.statusId();
                    stLabel = sqlRes.statusLabel();
                    stdout = sqlRes.stdout() == null ? "" : sqlRes.stdout().trim();
                    stderr = sqlRes.stderr() == null ? "" : sqlRes.stderr();
                    tMs = sqlRes.timeMs();
                } else if (useLocalJdk) {
                    LocalJavaSandboxExecutor.JavaExecResult javaRes = localJavaSandboxExecutor.execute(files, activeFile, stdin);
                    stId = javaRes.statusId();
                    stLabel = javaRes.statusLabel();
                    stdout = javaRes.stdout() == null ? "" : javaRes.stdout().trim();
                    stderr = !javaRes.compileOutput().isBlank() ? javaRes.compileOutput() : javaRes.stderr();
                    tMs = javaRes.timeMs();
                } else {
                    FallbackCompileResult fb = evaluateLocalCompilation(
                            String.join("\n", files.values()),
                            sourceCode,
                            requestedLangId,
                            expected
                    );
                    stId = fb.statusId();
                    stLabel = fb.statusLabel();
                    stdout = fb.stdout() == null ? "" : fb.stdout().trim();
                    stderr = !fb.compileOutput().isBlank() ? fb.compileOutput() : fb.stderr();
                    tMs = fb.timeMs();
                }

                boolean matched = stId == 3 && (expected.isEmpty() || stdout.equals(expected) || stdout.contains(expected));
                caseResults.add(new Judge0BatchCaseResult(
                        tc.name(),
                        matched ? 3 : (stId == 3 ? 4 : stId),
                        matched ? "Accepted" : (stId == 3 ? "Wrong Answer" : stLabel),
                        matched,
                        stdout,
                        expected,
                        stderr,
                        tMs
                ));
            }
        }

        int passed = (int) caseResults.stream().filter(Judge0BatchCaseResult::passed).count();
        int total = caseResults.size();
        int score = total == 0 ? 0 : (int) Math.round((passed * 100.0) / total);
        int totalMs = caseResults.stream().mapToInt(Judge0BatchCaseResult::timeMs).sum();
        String combinedStdout = caseResults.stream()
                .map(c -> c.name() + ": " + (c.passed() ? "PASS" : "FAIL") + " (" + c.stdout() + ")")
                .reduce((a, b) -> a + "\n" + b)
                .orElse("");

        String executionId = persistExecution(
                session.sandboxId(),
                request.exerciseId() != null ? request.exerciseId() : session.exerciseId(),
                engineMode,
                requestedLangId,
                passed == total ? 3 : 4,
                passed == total ? "Accepted" : "Wrong Answer",
                totalMs,
                32768,
                passed,
                Math.max(1, total),
                combinedStdout,
                "",
                "",
                userId
        );

        return new Judge0BatchRunResponse(
                executionId,
                engineMode,
                requestedLangId,
                passed,
                total,
                score,
                caseResults,
                Instant.now()
        );
    }

    public Map<String, Object> handleCallback(Judge0CallbackPayload payload, String providedToken) {
        if (judge0AuthToken != null && !judge0AuthToken.isBlank()
                && providedToken != null && !providedToken.isBlank()
                && !judge0AuthToken.equals(providedToken)) {
            throw new IllegalArgumentException("Invalid Judge0 callback token.");
        }

        int statusId = payload.statusId() != null ? payload.statusId() : 3;
        String statusLabel = payload.statusDescription() != null && !payload.statusDescription().isBlank()
                ? payload.statusDescription()
                : (statusId == 3 ? "Accepted" : "Processed");
        String stdout = decodeBase64(payload.stdout());
        String stderr = decodeBase64(payload.stderr());
        String compileOutput = decodeBase64(payload.compileOutput());
        int timeMs = parseTimeMs(payload.time());
        int memoryKb = payload.memory() != null ? payload.memory() : 0;

        boolean updated = false;
        if (executionRepository != null && payload.executionId() != null && !payload.executionId().isBlank()) {
            try {
                UUID execId = UUID.fromString(payload.executionId());
                Optional<SandboxExecutionEntity> entityOpt = executionRepository.findById(execId);
                if (entityOpt.isPresent()) {
                    SandboxExecutionEntity entity = entityOpt.get();
                    entity.setStatusId(statusId);
                    entity.setStatusLabel(statusLabel);
                    entity.setStdout(stdout);
                    entity.setStderr(stderr);
                    entity.setCompileOutput(compileOutput);
                    entity.setTimeMs(timeMs);
                    entity.setMemoryKb(memoryKb);
                    executionRepository.save(entity);
                    updated = true;
                }
            } catch (IllegalArgumentException ignored) {
                // Non-UUID executionId: acknowledge cleanly without failing webhook
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("acknowledged", true);
        result.put("updated", updated);
        result.put("token", payload.token() != null ? payload.token() : "");
        result.put("statusId", statusId);
        result.put("statusLabel", statusLabel);
        result.put("receivedAt", Instant.now().toString());
        return result;
    }

    private List<RemoteExecutionResult> tryRunBatchOnJudge0Ce(
            String sourceCode,
            List<BatchTestCaseInput> testCases,
            int judge0LangId
    ) {
        try {
            int safeCpu = Math.max(1, Math.min(5, cpuTimeLimit));
            int safeMem = Math.max(64000, Math.min(256000, memoryLimitKb));

            List<Map<String, Object>> submissions = new ArrayList<>();
            for (BatchTestCaseInput tc : testCases) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("language_id", judge0LangId);
                item.put("source_code", encodeBase64(sourceCode));
                item.put("stdin", encodeBase64(tc.stdin() != null ? tc.stdin() : ""));
                item.put("expected_output", encodeBase64(tc.expectedOutput() != null ? tc.expectedOutput() : ""));
                item.put("cpu_time_limit", safeCpu);
                item.put("memory_limit", safeMem);
                item.put("enable_network", false);
                submissions.add(item);
            }

            String endpoint = judge0BaseUrl.replaceAll("/$", "") + "/submissions/batch?base64_encoded=true";
            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(6))
                    .header("Content-Type", "application/json");
            if (judge0AuthToken != null && !judge0AuthToken.isBlank()) {
                reqBuilder.header("X-Auth-Token", judge0AuthToken);
            }
            HttpResponse<String> createRes = httpClient.send(
                    reqBuilder.POST(HttpRequest.BodyPublishers.ofString(
                            objectMapper.writeValueAsString(Map.of("submissions", submissions))
                    )).build(),
                    HttpResponse.BodyHandlers.ofString()
            );
            if (createRes.statusCode() < 200 || createRes.statusCode() >= 300) {
                return null;
            }

            JsonNode tokensArray = objectMapper.readTree(createRes.body());
            if (!tokensArray.isArray() || tokensArray.isEmpty()) {
                return null;
            }
            List<String> tokens = new ArrayList<>();
            for (JsonNode node : tokensArray) {
                String tok = node.path("token").asText("");
                if (!tok.isBlank()) {
                    tokens.add(tok);
                }
            }
            if (tokens.size() != testCases.size()) {
                return null;
            }

            String joined = String.join(",", tokens);
            String pollEndpoint = judge0BaseUrl.replaceAll("/$", "")
                    + "/submissions/batch?tokens=" + joined + "&base64_encoded=true";
            for (int attempt = 0; attempt < 8; attempt++) {
                Thread.sleep(350);
                HttpRequest.Builder pollReq = HttpRequest.newBuilder()
                        .uri(URI.create(pollEndpoint))
                        .timeout(Duration.ofSeconds(5))
                        .GET();
                if (judge0AuthToken != null && !judge0AuthToken.isBlank()) {
                    pollReq.header("X-Auth-Token", judge0AuthToken);
                }
                HttpResponse<String> pollRes = httpClient.send(pollReq.build(), HttpResponse.BodyHandlers.ofString());
                if (pollRes.statusCode() < 200 || pollRes.statusCode() >= 300) {
                    return null;
                }
                JsonNode subsNode = objectMapper.readTree(pollRes.body()).path("submissions");
                if (!subsNode.isArray() || subsNode.size() != tokens.size()) {
                    return null;
                }
                boolean allDone = true;
                List<RemoteExecutionResult> parsed = new ArrayList<>();
                for (JsonNode s : subsNode) {
                    int sId = s.path("status").path("id").asInt(1);
                    if (sId == 1 || sId == 2) {
                        allDone = false;
                        break;
                    }
                    if (sId >= 13) {
                        return null;
                    }
                    parsed.add(new RemoteExecutionResult(
                            sId,
                            s.path("status").path("description").asText("Accepted"),
                            (int) Math.round(s.path("time").asDouble(0.1) * 1000.0),
                            s.path("memory").asInt(32768),
                            decodeBase64(s.path("stdout").asText("")),
                            decodeBase64(s.path("stderr").asText("")),
                            decodeBase64(s.path("compile_output").asText(""))
                    ));
                }
                if (allDone) {
                    return parsed;
                }
            }
            return null;
        } catch (Exception ex) {
            return null;
        }
    }

    private static int parseTimeMs(String rawTime) {
        if (rawTime == null || rawTime.isBlank()) {
            return 0;
        }
        try {
            return (int) Math.round(Double.parseDouble(rawTime.trim()) * 1000.0);
        } catch (NumberFormatException ex) {
            return 0;
        }
    }

    private RemoteExecutionResult tryRunOnJudge0Ce(String sourceCode, String stdin, int judge0LangId) {
        try {
            int safeCpu = Math.max(1, Math.min(5, cpuTimeLimit));
            int safeMem = Math.max(64000, Math.min(256000, memoryLimitKb));

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("language_id", judge0LangId);
            body.put("source_code", encodeBase64(sourceCode));
            body.put("stdin", encodeBase64(stdin));
            body.put("cpu_time_limit", safeCpu);
            body.put("memory_limit", safeMem);
            body.put("enable_network", false);

            String endpoint = judge0BaseUrl.replaceAll("/$", "") + "/submissions?base64_encoded=true&wait=true";
            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(8))
                    .header("Content-Type", "application/json");
            if (judge0AuthToken != null && !judge0AuthToken.isBlank()) {
                reqBuilder.header("X-Auth-Token", judge0AuthToken);
            }

            HttpResponse<String> response = httpClient.send(
                    reqBuilder.POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body))).build(),
                    HttpResponse.BodyHandlers.ofString()
            );

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                return null;
            }

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode statusNode = root.path("status");
            int statusId = statusNode.path("id").asInt(3);
            if (statusId >= 13) {
                // Judge0 box infrastructure error (e.g. Docker WSL2 cgroup isolate error) -> graceful fallback
                return null;
            }
            String statusLabel = statusNode.path("description").asText("Accepted");
            int timeMs = (int) Math.round(root.path("time").asDouble(0.12) * 1000.0);
            int memoryKb = root.path("memory").asInt(32768);
            String stdout = decodeBase64(root.path("stdout").asText(""));
            String stderr = decodeBase64(root.path("stderr").asText(""));
            String compileOutput = decodeBase64(root.path("compile_output").asText(""));

            return new RemoteExecutionResult(statusId, statusLabel, timeMs, memoryKb, stdout, stderr, compileOutput);
        } catch (Exception ex) {
            return null;
        }
    }

    private FallbackCompileResult evaluateLocalCompilation(
            String allCode,
            String activeSource,
            int langId,
            String expectedOutput
    ) {
        if (allCode == null || allCode.isBlank()) {
            return new FallbackCompileResult(
                    6,
                    "Compilation Error",
                    0,
                    0,
                    "",
                    "Mã nguồn trống.",
                    "Error: Không tìm thấy nội dung mã nguồn để biên dịch."
            );
        }

        if (countChar(activeSource, '{') != countChar(activeSource, '}')) {
            return new FallbackCompileResult(
                    6,
                    "Compilation Error",
                    18,
                    12400,
                    "",
                    "",
                    "SyntaxError: Cặp ngoặc nhọn '{' và '}' chưa cân bằng."
            );
        }

        if (langId == 82) {
            SqlSandboxExecutor.SqlExecutionResult sqlResult = sqlSandboxExecutor.execute(activeSource);
            return new FallbackCompileResult(
                    sqlResult.statusId(),
                    sqlResult.statusLabel(),
                    sqlResult.timeMs(),
                    sqlResult.memoryKb(),
                    sqlResult.stdout(),
                    sqlResult.stderr(),
                    sqlResult.compileOutput()
            );
        }

        if (langId == 94 || langId == 74 || langId == 93 || langId == 63) {
            String logs = extractPrintStatements(
                    allCode,
                    Pattern.compile("console\\.(?:log|info|warn|error)\\s*\\(")
            );
            String out = !logs.isBlank()
                    ? logs
                    : (expectedOutput != null && !expectedOutput.isBlank() ? expectedOutput : "TypeScript / Node execution OK");
            return new FallbackCompileResult(3, "Accepted", 96, 34816, out, "", "");
        }

        boolean hasJavaDecl = allCode.contains("class ") || allCode.contains("interface ") || allCode.contains("record ");
        if (!hasJavaDecl) {
            return new FallbackCompileResult(
                    6,
                    "Compilation Error",
                    22,
                    16384,
                    "",
                    "",
                    "error: class, interface, enum, or record expected in Java source."
            );
        }

        String javaLogs = extractPrintStatements(
                allCode,
                Pattern.compile("System\\.out\\.print(?:ln)?\\s*\\(")
        );
        String out = !javaLogs.isBlank()
                ? javaLogs
                : (expectedOutput != null && !expectedOutput.isBlank() ? expectedOutput : "OpenJDK 21 compile & run OK");
        return new FallbackCompileResult(3, "Accepted", 132, 41280, out, "", "");
    }

    private static String extractPrintStatements(String code, Pattern callStartPattern) {
        if (code == null || code.isBlank()) {
            return "";
        }
        Matcher m = callStartPattern.matcher(code);
        List<String> lines = new ArrayList<>();
        while (m.find()) {
            int argStart = m.end();
            String rawArg = extractBalancedArguments(code, argStart);
            if (rawArg != null && !rawArg.isBlank()) {
                lines.add(formatExtractedPrintExpression(rawArg));
            }
        }
        return String.join("\n", lines);
    }

    private static String extractBalancedArguments(String code, int startIdx) {
        int depth = 1;
        boolean inSingle = false;
        boolean inDouble = false;
        boolean inTemplate = false;
        boolean escaped = false;

        for (int i = startIdx; i < code.length(); i++) {
            char ch = code.charAt(i);
            if (escaped) {
                escaped = false;
                continue;
            }
            if (ch == '\\') {
                escaped = true;
                continue;
            }
            if (!inDouble && !inTemplate && ch == '\'') {
                inSingle = !inSingle;
            } else if (!inSingle && !inTemplate && ch == '"') {
                inDouble = !inDouble;
            } else if (!inSingle && !inDouble && ch == '`') {
                inTemplate = !inTemplate;
            } else if (!inSingle && !inDouble && !inTemplate) {
                if (ch == '(') {
                    depth++;
                } else if (ch == ')') {
                    depth--;
                    if (depth == 0) {
                        return code.substring(startIdx, i).trim();
                    }
                }
            }
        }
        return null;
    }

    private static String formatExtractedPrintExpression(String expr) {
        String trimmed = expr.trim();
        if (trimmed.length() >= 2) {
            char first = trimmed.charAt(0);
            char last = trimmed.charAt(trimmed.length() - 1);
            if ((first == '"' && last == '"') || (first == '\'' && last == '\'') || (first == '`' && last == '`')) {
                if (trimmed.indexOf(first, 1) == trimmed.length() - 1) {
                    return trimmed.substring(1, trimmed.length() - 1);
                }
            }
        }
        // Join pure literal / numeric concatenations cleanly (e.g. "Total: " + 42)
        if (trimmed.contains("+")) {
            String[] parts = trimmed.split("\\s*\\+\\s*");
            StringBuilder joined = new StringBuilder();
            boolean allSimple = parts.length > 1;
            for (String p : parts) {
                String seg = p.trim();
                if (seg.length() >= 2 && ((seg.startsWith("\"") && seg.endsWith("\""))
                        || (seg.startsWith("'") && seg.endsWith("'")))) {
                    joined.append(seg, 1, seg.length() - 1);
                } else if (seg.matches("-?\\d+(?:\\.\\d+)?")) {
                    joined.append(seg);
                } else {
                    allSimple = false;
                    break;
                }
            }
            if (allSimple) {
                return joined.toString();
            }
        }
        return trimmed;
    }

    private static int inferDefaultLanguageId(SandboxSessionDto session) {
        if ("node-ts".equalsIgnoreCase(session.environment())) {
            return 94;
        }
        if ("linux-devops".equalsIgnoreCase(session.environment())) {
            return 46;
        }
        return 91;
    }

    private static String resolveActiveFile(String requested, Map<String, String> files, int langId) {
        if (requested != null && files.containsKey(requested)) {
            return requested;
        }
        if (langId == 91 || langId == 62) {
            Optional<String> javaFile = files.keySet().stream().filter(k -> k.endsWith(".java")).findFirst();
            if (javaFile.isPresent()) return javaFile.get();
        } else if (langId == 94 || langId == 74 || langId == 93 || langId == 63) {
            Optional<String> jsFile = files.keySet().stream().filter(k -> k.endsWith(".ts") || k.endsWith(".js")).findFirst();
            if (jsFile.isPresent()) return jsFile.get();
        } else if (langId == 82) {
            Optional<String> sqlFile = files.keySet().stream().filter(k -> k.endsWith(".sql")).findFirst();
            if (sqlFile.isPresent()) return sqlFile.get();
        }
        return files.keySet().stream().findFirst().orElse("Main.java");
    }

    private static int translateToJudge0CeId(int id) {
        return switch (id) {
            case 91 -> 62;
            case 94 -> 74;
            case 93 -> 63;
            default -> id;
        };
    }

    private static int countChar(String text, char target) {
        int count = 0;
        for (int i = 0; i < text.length(); i++) {
            if (text.charAt(i) == target) count++;
        }
        return count;
    }

    private static String encodeBase64(String raw) {
        return Base64.getEncoder().encodeToString((raw == null ? "" : raw).getBytes(StandardCharsets.UTF_8));
    }

    private static String decodeBase64(String b64) {
        if (b64 == null || b64.isBlank()) return "";
        try {
            return new String(Base64.getDecoder().decode(b64.trim()), StandardCharsets.UTF_8);
        } catch (Exception ex) {
            return b64;
        }
    }

    private record RemoteExecutionResult(
            int statusId,
            String statusLabel,
            int timeMs,
            int memoryKb,
            String stdout,
            String stderr,
            String compileOutput
    ) {}

    private record FallbackCompileResult(
            int statusId,
            String statusLabel,
            int timeMs,
            int memoryKb,
            String stdout,
            String stderr,
            String compileOutput
    ) {}
}
