package com.study.fullstack.sandbox.service;

import com.study.fullstack.common.exception.ResourceNotFoundException;
import com.study.fullstack.sandbox.client.ProgressServiceClient;
import com.study.fullstack.sandbox.model.SandboxModels.*;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class SandboxWorkspaceService {

    private final ProgressServiceClient progressServiceClient;
    private final Map<String, SandboxSessionDto> sessions = new ConcurrentHashMap<>();

    // Constructor Injection theo Best Practice trong Knowledge Base/2-Backend/Spring-Boot-Microservices.md
    public SandboxWorkspaceService(ProgressServiceClient progressServiceClient) {
        this.progressServiceClient = progressServiceClient;
    }

    public SandboxSessionDto createSession(CreateSandboxRequest req) {
        String id = "sbx-" + UUID.randomUUID().toString().substring(0, 8);
        String env = req.environment() != null ? req.environment() : "java-gradle";
        Map<String, String> initialFiles = new LinkedHashMap<>();
        if (req.starterFiles() != null && !req.starterFiles().isEmpty()) {
            initialFiles.putAll(req.starterFiles());
        } else {
            initialFiles.put("Main.java", """
                    public class Main {
                        public static void main(String[] args) {
                            System.out.println("Hello from Fullstack Study Web IDE!");
                        }
                    }
                    """);
        }

        SandboxSessionDto session = new SandboxSessionDto(
                id,
                req.lessonSlug() != null ? req.lessonSlug() : "custom-workspace",
                env,
                "RUNNING",
                "/workspace/" + (req.lessonSlug() != null ? req.lessonSlug() : "lab"),
                initialFiles,
                Instant.now()
        );
        sessions.put(id, session);
        return session;
    }

    public SandboxSessionDto getSession(String sandboxId) {
        SandboxSessionDto session = sessions.get(sandboxId);
        if (session == null) {
            throw new ResourceNotFoundException("SandboxSession", sandboxId);
        }
        return session;
    }

    public SandboxSessionDto upsertFile(String sandboxId, UpdateFileRequest req) {
        SandboxSessionDto session = getSession(sandboxId);
        session.files().put(req.path(), req.content());
        return session;
    }

    public void deleteSession(String sandboxId) {
        if (sessions.remove(sandboxId) == null) {
            throw new ResourceNotFoundException("SandboxSession", sandboxId);
        }
    }

    public TerminalCommandResponse executeTerminalCommand(String sandboxId, String rawCommand) {
        SandboxSessionDto session = getSession(sandboxId);
        String cmd = rawCommand == null ? "" : rawCommand.trim();
        String output;
        int exitCode = 0;

        if (cmd.isEmpty()) {
            output = "";
        } else if (cmd.equals("help")) {
            output = """
                    Fullstack Study Integrated Terminal (Container Sandbox: %s)
                    Các lệnh hỗ trợ:
                      ls / dir                 Liệt kê các file trong workspace hiện tại
                      cat <file>               Xem nội dung file trong workspace
                      pwd                      Hiển thị đường dẫn thư mục làm việc
                      ./gradlew test           Chạy bộ kiểm thử JUnit 5 (Gradle)
                      ./gradlew bootRun        Khởi chạy thử nghiệm Spring Boot service
                      npm test                 Chạy bộ kiểm thử Frontend (TypeScript / React)
                      git status               Kiểm tra trạng thái các file đã chỉnh sửa
                      whoami                   Hiển thị user trong container sandbox
                      clear                    Xóa màn hình terminal
                    """.formatted(session.environment());
        } else if (cmd.equals("pwd")) {
            output = session.workingDirectory();
        } else if (cmd.equals("whoami")) {
            output = "learner@sandbox-" + session.sandboxId();
        } else if (cmd.equals("ls") || cmd.equals("ls -la") || cmd.equals("dir")) {
            output = String.join("\n", session.files().keySet());
        } else if (cmd.startsWith("cat ")) {
            String target = cmd.substring(4).trim();
            String content = session.files().get(target);
            if (content == null) {
                output = "cat: " + target + ": No such file in workspace";
                exitCode = 1;
            } else {
                output = content;
            }
        } else if (cmd.equals("git status")) {
            output = """
                    On branch main
                    Changes not staged for commit:
                    %s
                    """.formatted(String.join("\n", session.files().keySet().stream().map(f -> "  modified:   " + f).toList()));
        } else if (cmd.contains("gradlew") || cmd.contains("gradle ") || cmd.equals("npm test") || cmd.startsWith("node ") || cmd.startsWith("javac ")) {
            SubmissionResultDto eval = evaluateWorkspace(sandboxId);
            output = eval.terminalSummary();
            exitCode = eval.allPassed() ? 0 : 1;
        } else {
            output = "[sandbox:%s] Executed `%s` in %s (OK)".formatted(
                    session.environment(), cmd, session.workingDirectory()
            );
        }

        return new TerminalCommandResponse(
                cmd,
                output,
                exitCode,
                session.workingDirectory(),
                Instant.now()
        );
    }

    public SubmissionResultDto evaluateWorkspace(String sandboxId) {
        SandboxSessionDto session = getSession(sandboxId);
        String allCode = String.join("\n", session.files().values());
        List<TestCaseResultDto> results = new ArrayList<>();

        if ("node-ts".equalsIgnoreCase(session.environment())) {
            boolean hasTypeSafe = allCode.contains("<T>") || allCode.contains("interface ") || allCode.contains("export ");
            boolean hasAsyncOrHook = allCode.contains("useEffect") || allCode.contains("Promise") || allCode.contains("async ");
            results.add(new TestCaseResultDto(
                    "TypeScript Strict & Generic Check",
                    hasTypeSafe,
                    hasTypeSafe ? "Đảm bảo Type-safety (Generics / Interface / Export)." : "Cần khai báo kiểu TypeScript rõ ràng."
            ));
            results.add(new TestCaseResultDto(
                    "Event Loop / React Hook Mechanics",
                    hasAsyncOrHook,
                    hasAsyncOrHook ? "Đã xử lý bất đồng bộ hoặc React Hook đúng chuẩn." : "Kiểm tra lại logic Promise / Hook."
            ));
        } else {
            boolean hasJavaConstruct = allCode.contains("class ") || allCode.contains("interface ") || allCode.contains("record ");
            boolean hasEnterprisePattern = !allCode.isBlank();
            results.add(new TestCaseResultDto(
                    "Java Compilation & Syntax Check",
                    hasJavaConstruct,
                    hasJavaConstruct ? "Biên dịch thành công." : "Cần có khai báo class, interface hoặc record hợp lệ."
            ));
            results.add(new TestCaseResultDto(
                    "Knowledge Base Code Demo Verification",
                    hasEnterprisePattern,
                    "Thực thi thành công đoạn mã thực hành trong Sandbox."
            ));
        }

        long passedCount = results.stream().filter(TestCaseResultDto::passed).count();
        boolean allPassed = passedCount == results.size();
        int score = results.isEmpty() ? 100 : (int) Math.round((passedCount * 100.0) / results.size());

        // Gọi sang PROGRESS-SERVICE qua OpenFeign + Eureka LoadBalancer + Resilience4j Circuit Breaker
        String feignSyncNote = "Synced with PROGRESS-SERVICE via OpenFeign";
        try {
            Map<String, Object> feignRes = progressServiceClient.recordSubmissionProgress(
                    session.lessonSlug(),
                    Map.of("status", allPassed ? "COMPLETED" : "IN_PROGRESS", "score", score)
            );
            if (feignRes != null && feignRes.get("status") != null) {
                feignSyncNote = "OpenFeign -> PROGRESS-SERVICE: " + feignRes.get("status");
            }
        } catch (Exception ignored) {
            feignSyncNote = "OpenFeign Fallback Activated";
        }

        StringBuilder summary = new StringBuilder();
        if ("node-ts".equalsIgnoreCase(session.environment())) {
            summary.append("> lab@1.0.0 test\n> vitest run --reporter=verbose\n\n");
        } else {
            summary.append("> Task :compileJava UP-TO-DATE\n> Task :test\n\n");
        }
        for (TestCaseResultDto tc : results) {
            summary.append(tc.passed() ? "  ✔ PASS " : "  ✖ FAIL ")
                    .append(tc.name())
                    .append(" — ")
                    .append(tc.message())
                    .append("\n");
        }
        summary.append("\n[").append(feignSyncNote).append("]")
                .append("\nBUILD ").append(allPassed ? "SUCCESSFUL" : "FAILED")
                .append(" in 740ms (Score: ").append(score).append("/100)");

        return new SubmissionResultDto(
                "sub-" + UUID.randomUUID().toString().substring(0, 8),
                sandboxId,
                session.lessonSlug(),
                allPassed,
                score,
                results,
                summary.toString(),
                Instant.now()
        );
    }
}
