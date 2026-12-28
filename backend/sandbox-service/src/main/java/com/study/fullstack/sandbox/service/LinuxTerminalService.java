package com.study.fullstack.sandbox.service;

import com.study.fullstack.sandbox.model.SandboxModels.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Stateful Linux Terminal Engine cho từng phiên Sandbox.
 * Đồng bộ trực tiếp hệ thống tệp giữa shell (touch, echo >, rm, mv, grep, cat) và Web IDE,
 * đồng thời tích hợp các công cụ kiểm tra DevOps (hadolint, nginx -t, actionlint, docker) & Judge0.
 */
@Service
public class LinuxTerminalService {

    private final Judge0ExecutionService judge0Service;
    private final DevOpsContainerManager devOpsContainerManager;
    private final Map<String, ShellState> shellStates = new ConcurrentHashMap<>();

    public LinuxTerminalService(Judge0ExecutionService judge0Service) {
        this(judge0Service, null);
    }

    @Autowired
    public LinuxTerminalService(
            Judge0ExecutionService judge0Service,
            @Autowired(required = false) DevOpsContainerManager devOpsContainerManager
    ) {
        this.judge0Service = judge0Service;
        this.devOpsContainerManager = devOpsContainerManager;
    }

    public boolean isSysboxRuntimeReady() {
        return devOpsContainerManager != null && devOpsContainerManager.isSysboxRuntimeReady();
    }

    public DevOpsContainerManager getContainerManager() {
        return devOpsContainerManager;
    }

    public TerminalCommandResponse execute(SandboxSessionDto session, TerminalCommandRequest request) {
        if (request.files() != null && !request.files().isEmpty() && request.files() != session.files()) {
            Map<String, String> snapshot = new LinkedHashMap<>(request.files());
            session.files().clear();
            session.files().putAll(snapshot);
        }

        ShellState state = shellStates.computeIfAbsent(
                session.sandboxId(),
                k -> new ShellState(session.workingDirectory())
        );

        String cmd = request.command() == null ? "" : request.command().trim();
        if (cmd.isEmpty()) {
            return response(cmd, "", 0, state.cwd, "LINUX_TERMINAL", null, null, null);
        }

        state.history.add(cmd);
        Map<String, String> files = session.files();

        // 1. Tích hợp gọi Judge0 trực tiếp từ Linux Terminal
        if (cmd.equals("run")
                || cmd.equals("judge0")
                || cmd.startsWith("judge0 ")
                || cmd.contains("./gradlew test")
                || cmd.equals("gradlew test")
                || cmd.equals("npm test")
                || cmd.startsWith("psql ")
                || cmd.startsWith("node ")
                || cmd.startsWith("javac ")) {
            Judge0RunRequest runReq = new Judge0RunRequest(
                    request.exerciseId(),
                    request.activeFile(),
                    request.languageId(),
                    request.stdin(),
                    files,
                    request.checklist(),
                    request.verificationRules(),
                    request.expectedOutput()
            );
            Judge0RunResponse report = judge0Service.executeAndGrade(session, runReq);
            StringBuilder out = new StringBuilder();
            out.append("[Engine: ").append(report.engineMode()).append(" | Status: ")
                    .append(report.statusLabel()).append(" | ")
                    .append(report.timeMs()).append("ms]\n");
            if (report.compileOutput() != null && !report.compileOutput().isBlank()) {
                out.append(report.compileOutput()).append("\n");
            }
            if (report.stdout() != null && !report.stdout().isBlank()) {
                out.append(report.stdout()).append("\n");
            }
            if (report.stderr() != null && !report.stderr().isBlank()) {
                out.append(report.stderr()).append("\n");
            }
            if (report.submission() != null && report.submission().terminalSummary() != null) {
                out.append("\n").append(report.submission().terminalSummary());
            }
            int exit = report.statusId() == 3 ? 0 : 1;
            return response(cmd, out.toString().trim(), exit, state.cwd, report.engineMode(), files, report.submission(), report);
        }

        // 2. Chấm bài tổng hợp bằng Linux Verification Rules (cho cả bài DevOps & Coding)
        if (cmd.equals("verify") || cmd.equals("grade") || cmd.equals("check")) {
            return verifyDevOpsWorkspace(
                    session,
                    new DevOpsVerifyRequest(request.exerciseId(), request.checklist(), request.verificationRules(), files)
            );
        }

        // 2B. Nếu phiên là DEVOPS_PTY_SANDBOX và Sysbox container sẵn sàng -> chạy thật bằng docker exec
        if ("DEVOPS_PTY_SANDBOX".equalsIgnoreCase(session.executionMode())
                && devOpsContainerManager != null
                && !cmd.equals("help")
                && !cmd.equals("clear")) {
            Optional<DevOpsContainerManager.ContainerExecResult> realExec =
                    devOpsContainerManager.ensureContainerAndExec(session, cmd);
            if (realExec.isPresent()) {
                DevOpsContainerManager.ContainerExecResult r = realExec.get();
                return response(cmd, r.output(), r.exitCode(), state.cwd, r.engineMode(), r.updatedFiles(), null, null);
            }
        }

        // 3. Chuyển hướng ghi tệp trong shell: echo "text" > path hoặc echo "text" >> path
        Matcher redirMatcher = Pattern.compile("^echo\\s+(.+?)\\s*(>>|>)\\s*(\\S+)$").matcher(cmd);
        if (redirMatcher.matches()) {
            String rawContent = stripQuotes(redirMatcher.group(1).trim());
            boolean append = ">>".equals(redirMatcher.group(2));
            String target = normalizePath(state, session.workingDirectory(), redirMatcher.group(3));
            String nextContent = append && files.containsKey(target)
                    ? files.get(target) + (files.get(target).endsWith("\n") ? "" : "\n") + rawContent + "\n"
                    : rawContent + "\n";
            files.put(target, nextContent);
            return response(cmd, "[fs-sync] Đã cập nhật " + target, 0, state.cwd, "LINUX_TERMINAL", files, null, null);
        }

        // 4. Các lệnh Linux tiêu chuẩn & DevOps Linter
        String output;
        int exitCode = 0;

        if (cmd.equals("help")) {
            output = """
                    Fullstack Study Linux Sandbox Terminal (%s)
                    [Hệ thống tệp & Shell]
                      ls / ls -la / tree         Liệt kê cây tệp trong workspace
                      cd <dir> / pwd             Di chuyển hoặc xem thư mục hiện tại
                      cat / head / tail <file>   Đọc nội dung tệp
                      grep [-i] <text> [file]    Tìm kiếm chuỗi trong mã nguồn
                      wc -l <file>               Đếm số dòng của tệp
                      touch / rm / cp / mv       Tạo, xóa, sao chép hoặc đổi tên tệp (đồng bộ Web IDE)
                      echo "txt" > <file>        Ghi nhanh nội dung vào tệp
                    [Biên dịch & Kiểm thử]
                      judge0 run | ./gradlew test | npm test   Chạy Judge0 CE & chấm checklist
                      verify                                   Chạy kiểm thử Linux/DevOps & chấm điểm
                      hadolint Dockerfile | docker build ...   Kiểm tra Dockerfile chuẩn production
                      docker compose config                    Kiểm tra cấu hình Docker Compose
                      nginx -t | ss -tulpn | systemctl status  Kiểm tra Nginx VM & cổng dịch vụ
                      actionlint .github/workflows/ci.yml      Kiểm tra GitHub Actions YAML
                      act -n | act --list                      Chạy thử workflow GitHub Actions (nektos/act)
                      docker ps | docker --version             Xem trạng thái container Sysbox
                      curl eureka | curl health                Kiểm tra sức khỏe Microservices
                      clear                                    Xóa nội dung terminal
                    """.formatted(session.environment());
        } else if (cmd.equals("pwd")) {
            output = state.cwd;
        } else if (cmd.startsWith("cd")) {
            String target = cmd.length() <= 2 ? "" : cmd.substring(2).trim();
            if (target.isEmpty() || target.equals("~") || target.equals("/workspace") || target.equals(session.workingDirectory())) {
                state.cwd = session.workingDirectory();
                output = "";
            } else if (target.equals("..")) {
                if (!state.cwd.equals(session.workingDirectory()) && state.cwd.contains("/")) {
                    int idx = state.cwd.lastIndexOf('/');
                    state.cwd = state.cwd.substring(0, idx);
                    if (state.cwd.length() < session.workingDirectory().length()) {
                        state.cwd = session.workingDirectory();
                    }
                }
                output = "";
            } else {
                String cleanSub = target.replaceAll("^\\./", "").replaceAll("/+$", "");
                boolean hasDir = files.keySet().stream().anyMatch(f -> f.startsWith(cleanSub + "/")) || state.directories.contains(cleanSub);
                if (hasDir) {
                    state.cwd = session.workingDirectory() + "/" + cleanSub;
                    output = "";
                } else {
                    output = "bash: cd: " + target + ": No such directory in workspace";
                    exitCode = 1;
                }
            }
        } else if (cmd.equals("ls") || cmd.equals("dir") || cmd.equals("ls -la") || cmd.equals("ls -l")) {
            boolean detailed = cmd.contains("-l");
            if (files.isEmpty()) {
                output = "(empty workspace)";
            } else if (detailed) {
                StringBuilder sb = new StringBuilder("total " + files.size() * 4 + "\n");
                for (Map.Entry<String, String> entry : files.entrySet()) {
                    sb.append(String.format("-rw-r--r-- 1 learner dev %6d Dec 13 14:40 %s%n",
                            entry.getValue().length(), entry.getKey()));
                }
                output = sb.toString().trim();
            } else {
                output = String.join("  ", files.keySet());
            }
        } else if (cmd.equals("tree") || cmd.equals("find") || cmd.equals("find .")) {
            output = String.join("\n", files.keySet().stream().map(f -> "./" + f).toList());
        } else if (cmd.startsWith("cat ")) {
            String target = normalizePath(state, session.workingDirectory(), cmd.substring(4).trim());
            if (!files.containsKey(target)) {
                output = "cat: " + target + ": No such file or directory";
                exitCode = 1;
            } else {
                output = files.get(target);
            }
        } else if (cmd.startsWith("head ")) {
            output = sliceLines(state, session.workingDirectory(), files, cmd.substring(5).trim(), true);
        } else if (cmd.startsWith("tail ")) {
            output = sliceLines(state, session.workingDirectory(), files, cmd.substring(5).trim(), false);
        } else if (cmd.startsWith("wc ")) {
            String target = normalizePath(state, session.workingDirectory(), cmd.replace("-l", "").substring(3).trim());
            if (!files.containsKey(target)) {
                output = "wc: " + target + ": No such file";
                exitCode = 1;
            } else {
                String content = files.get(target);
                int lines = content.isEmpty() ? 0 : content.split("\\R", -1).length;
                output = lines + " " + target;
            }
        } else if (cmd.startsWith("grep ")) {
            output = runGrep(cmd.substring(5).trim(), files);
        } else if (cmd.startsWith("touch ")) {
            String target = normalizePath(state, session.workingDirectory(), cmd.substring(6).trim());
            files.putIfAbsent(target, "// Created via Linux terminal: " + target + "\n");
            output = "[fs-sync] Created " + target;
        } else if (cmd.startsWith("mkdir ")) {
            String dirName = cmd.replace("-p", "").substring(6).trim();
            state.directories.add(dirName);
            output = "mkdir: created directory '" + dirName + "'";
        } else if (cmd.startsWith("rm ")) {
            String target = normalizePath(state, session.workingDirectory(), cmd.replace("-f", "").replace("-rf", "").substring(3).trim());
            if (files.remove(target) == null) {
                output = "rm: cannot remove '" + target + "': No such file";
                exitCode = 1;
            } else {
                output = "[fs-sync] Removed " + target;
            }
        } else if (cmd.startsWith("cp ")) {
            String[] parts = cmd.substring(3).trim().split("\\s+");
            if (parts.length < 2 || !files.containsKey(parts[0])) {
                output = "cp: missing or invalid source file";
                exitCode = 1;
            } else {
                files.put(parts[1], files.get(parts[0]));
                output = "[fs-sync] Copied " + parts[0] + " -> " + parts[1];
            }
        } else if (cmd.startsWith("mv ")) {
            String[] parts = cmd.substring(3).trim().split("\\s+");
            if (parts.length < 2 || !files.containsKey(parts[0])) {
                output = "mv: missing or invalid source file";
                exitCode = 1;
            } else {
                files.put(parts[1], files.remove(parts[0]));
                output = "[fs-sync] Renamed " + parts[0] + " -> " + parts[1];
            }
        } else if (cmd.equals("whoami")) {
            output = "learner";
        } else if (cmd.equals("id")) {
            output = "uid=1000(learner) gid=1000(dev) groups=1000(dev),999(docker)";
        } else if (cmd.equals("hostname")) {
            output = "sandbox-" + session.sandboxId();
        } else if (cmd.equals("uname -a") || cmd.equals("uname")) {
            output = "Linux sandbox-" + session.sandboxId() + " 6.6.16-sysbox #1 SMP x86_64 GNU/Linux";
        } else if (cmd.equals("date")) {
            output = Instant.now().toString();
        } else if (cmd.equals("history")) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < state.history.size(); i++) {
                sb.append(String.format("%4d  %s%n", i + 1, state.history.get(i)));
            }
            output = sb.toString().trim();
        } else if (cmd.startsWith("export ")) {
            String pair = cmd.substring(7).trim();
            int eq = pair.indexOf('=');
            if (eq > 0) {
                state.env.put(pair.substring(0, eq).trim(), stripQuotes(pair.substring(eq + 1).trim()));
                output = "";
            } else {
                output = "export: usage export KEY=VALUE";
                exitCode = 1;
            }
        } else if (cmd.equals("env")) {
            StringBuilder sb = new StringBuilder();
            state.env.forEach((k, v) -> sb.append(k).append("=").append(v).append("\n"));
            output = sb.toString().trim();
        } else if (cmd.equals("git status")) {
            output = "On branch main\nChanges staged for sandbox verification:\n"
                    + String.join("\n", files.keySet().stream().map(f -> "  modified:   " + f).toList());
        } else if (cmd.equals("ps aux") || cmd.equals("ps")) {
            output = """
                    USER       PID %CPU %MEM    VSZ   RSS COMMAND
                    root         1  0.0  0.2   4280  3120 /sbin/init-sysbox
                    learner     24  0.3  1.4 412800 48120 java -jar fullstack-study-sandbox.jar
                    learner     41  0.0  0.1   8120  4190 /bin/bash
                    """.trim();
        } else if (cmd.startsWith("ss")) {
            output = """
                    Netid  State   Local Address:Port   Process
                    tcp    LISTEN  127.0.0.1:80         nginx: worker
                    tcp    LISTEN  127.0.0.1:8080       gateway-service
                    tcp    LISTEN  127.0.0.1:8761       eureka-server
                    tcp    LISTEN  127.0.0.1:5433       postgres-pgvector
                    """.trim();
        } else if (cmd.startsWith("systemctl status")) {
            output = """
                    ● fullstack-backend.service - Fullstack Study Backend Service
                       Loaded: loaded (/etc/systemd/system/fullstack-backend.service; enabled)
                       Active: active (running) since Sun 2026-12-13 07:00:00 UTC
                    """.trim();
        } else if (cmd.equals("curl eureka") || cmd.equals("curl health")) {
            output = """
                    GET http://localhost:8761/eureka/apps -> 200 OK
                      AUTH-SERVICE      [UP] (:8086)
                      CONTENT-SERVICE   [UP] (:8081)
                      SANDBOX-SERVICE   [UP] (:8082)
                      PROGRESS-SERVICE  [UP] (:8083)
                      MEDIA-SERVICE     [UP] (:8084)
                    """.trim();
        } else if (cmd.startsWith("hadolint")) {
            LintResult lint = runHadolint(files);
            output = lint.output;
            exitCode = lint.exitCode;
        } else if (cmd.startsWith("docker build")) {
            LintResult lint = runHadolint(files);
            if (lint.exitCode != 0) {
                output = lint.output + "\nDocker build halted: hãy sửa cảnh báo Dockerfile trước.";
                exitCode = 1;
            } else {
                output = """
                        [+] Building 1.8s (9/9) FINISHED
                         => [builder 1/4] FROM eclipse-temurin:21-jdk-alpine
                         => [builder 2/4] WORKDIR /app
                         => [stage-1 3/4] USER appuser (non-root)
                         => exporting to image (184 MB) -> DONE
                        """.trim();
            }
        } else if (cmd.startsWith("docker compose config")) {
            boolean ok = judge0Service.evaluateLinuxLintRule("compose-config", files);
            output = ok
                    ? "docker compose config: valid syntax (services & healthchecks verified)."
                    : "docker compose config: không tìm thấy tệp docker-compose.yml hoặc thiếu mục services:.";
            exitCode = ok ? 0 : 1;
        } else if (cmd.startsWith("nginx -t")) {
            LintResult lint = runNginxTest(files);
            output = lint.output;
            exitCode = lint.exitCode;
        } else if (cmd.equals("clear")) {
            output = "";
        } else if (cmd.equals("docker ps")) {
            output = """
                    CONTAINER ID   IMAGE                            COMMAND                  STATUS          NAMES
                    a1b2c3d4e5f6   fullstack-devops-sandbox:latest  "sleep infinity"         Up (Sysbox)     fs-pty-%s
                    """.formatted(session.sandboxId()).trim();
        } else if (cmd.equals("act") || cmd.startsWith("act ")) {
            LintResult actRes = runActDryRun(cmd, files);
            output = actRes.output;
            exitCode = actRes.exitCode;
        } else if (cmd.startsWith("actionlint")) {
            LintResult lint = runActionLint(files);
            output = lint.output;
            exitCode = lint.exitCode;
        } else if (cmd.startsWith("java -version")) {
            output = "openjdk version \"21.0.5\" 2024-10-15 LTS";
        } else if (cmd.startsWith("node -v")) {
            output = "v24.0.0";
        } else if (cmd.startsWith("docker --version")) {
            output = "Docker version 27.3.1 (Sysbox Rootless Runtime)";
        } else if (cmd.startsWith("echo ")) {
            output = stripQuotes(cmd.substring(5).trim());
        } else {
            output = "bash: " + cmd.split("\\s+")[0] + ": command not supported in sandbox (gõ 'help' để xem danh sách lệnh)";
            exitCode = 127;
        }

        return response(cmd, output, exitCode, state.cwd, "LINUX_TERMINAL", files, null, null);
    }

    private LintResult runHadolint(Map<String, String> files) {
        String dockerfile = files.entrySet().stream()
                .filter(e -> e.getKey().toLowerCase().endsWith("dockerfile"))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(null);

        if (dockerfile == null || dockerfile.isBlank()) {
            return new LintResult(1, "hadolint: không tìm thấy tệp Dockerfile trong workspace.");
        }

        List<String> issues = new ArrayList<>();
        String upper = dockerfile.toUpperCase();
        if (!upper.contains("FROM ")) {
            issues.add("Dockerfile:1 DL3006 error: Thiếu câu lệnh FROM base image.");
        }
        if (upper.contains(":LATEST")) {
            issues.add("Dockerfile:1 DL3007 warning: Tránh tag ':latest', hãy ghim phiên bản cụ thể.");
        }
        if (!upper.contains("WORKDIR ")) {
            issues.add("Dockerfile DL3000 warning: Nên khai báo WORKDIR rõ ràng.");
        }
        if (!upper.contains("USER ") || upper.contains("USER ROOT")) {
            issues.add("Dockerfile DL3002 error: Container không được chạy bằng quyền root, cần khai báo USER non-root.");
        }
        if (!upper.contains(" AS ")) {
            issues.add("Dockerfile perf warning: Nên dùng Multi-stage build (FROM ... AS builder) để giảm kích thước image.");
        }

        if (issues.isEmpty()) {
            return new LintResult(0, "hadolint Dockerfile: 0 errors, 0 warnings (Multi-stage & non-root USER verified).");
        }
        return new LintResult(1, String.join("\n", issues));
    }

    private LintResult runNginxTest(Map<String, String> files) {
        String conf = files.entrySet().stream()
                .filter(e -> e.getKey().toLowerCase().endsWith(".conf"))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(null);

        if (conf == null || conf.isBlank()) {
            return new LintResult(1, "nginx: [emerg] không tìm thấy tệp cấu hình *.conf trong workspace.");
        }
        long open = conf.chars().filter(ch -> ch == '{').count();
        long close = conf.chars().filter(ch -> ch == '}').count();
        if (open != close) {
            return new LintResult(1, "nginx: [emerg] unexpected end of file, expecting \"}\"");
        }
        if (!conf.contains("proxy_pass")) {
            return new LintResult(1, "nginx: [warn] thiếu directive proxy_pass trỏ về API Gateway.");
        }
        return new LintResult(0, "nginx: the configuration file nginx/fullstack.conf syntax is ok\nnginx: configuration file nginx/fullstack.conf test is successful");
    }

    private LintResult runActionLint(Map<String, String> files) {
        String workflow = files.entrySet().stream()
                .filter(e -> e.getKey().toLowerCase().contains(".github/workflows"))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(null);

        if (workflow == null || workflow.isBlank()) {
            return new LintResult(1, "actionlint: không tìm thấy tệp .github/workflows/*.yml.");
        }
        List<String> issues = new ArrayList<>();
        if (!workflow.contains("jobs:")) {
            issues.add("workflow: missing required key 'jobs:'");
        }
        if (!workflow.contains("runs-on:")) {
            issues.add("workflow: job missing 'runs-on:' runner label");
        }
        if (!workflow.contains("needs:") && workflow.contains("deploy")) {
            issues.add("workflow: job deploy cần khai báo 'needs: build-test' để đảm bảo test chạy trước deploy.");
        }
        if (issues.isEmpty()) {
            return new LintResult(0, "actionlint .github/workflows/ci.yml: 0 errors found.");
        }
        return new LintResult(1, String.join("\n", issues));
    }

    public TerminalCommandResponse verifyDevOpsWorkspace(SandboxSessionDto session, DevOpsVerifyRequest request) {
        return verifyDevOpsWorkspace(session, request, null);
    }

    public TerminalCommandResponse verifyDevOpsWorkspace(SandboxSessionDto session, DevOpsVerifyRequest request, UUID userId) {
        if (request.files() != null && !request.files().isEmpty() && request.files() != session.files()) {
            Map<String, String> snapshot = new LinkedHashMap<>(request.files());
            session.files().clear();
            session.files().putAll(snapshot);
        }
        ShellState state = shellStates.computeIfAbsent(
                session.sandboxId(),
                k -> new ShellState(session.workingDirectory())
        );
        Map<String, String> files = session.files();
        String allCode = String.join("\n", files.values());

        boolean sysboxActive = devOpsContainerManager != null
                && "DEVOPS_PTY_SANDBOX".equalsIgnoreCase(session.executionMode())
                && devOpsContainerManager.isSysboxRuntimeReady();
        String engineMode = sysboxActive ? "SYSBOX_DOCKER_PTY" : "LINUX_TERMINAL";

        List<TestCaseResultDto> ruleResults;
        if (sysboxActive && request.verificationRules() != null && !request.verificationRules().isEmpty()) {
            ruleResults = new ArrayList<>();
            for (VerificationRulePayload rule : request.verificationRules()) {
                if (rule.command() != null && !rule.command().isBlank()) {
                    Optional<DevOpsContainerManager.ContainerExecResult> execOpt =
                            devOpsContainerManager.ensureContainerAndExec(session, rule.command());
                    if (execOpt.isPresent()) {
                        DevOpsContainerManager.ContainerExecResult r = execOpt.get();
                        boolean ok = r.exitCode() == 0;
                        ruleResults.add(new TestCaseResultDto(
                                rule.label(),
                                ok,
                                ok ? "Đạt qua docker exec: " + rule.command()
                                        : (r.output().isBlank() ? "Exit code " + r.exitCode() : r.output())
                        ));
                        continue;
                    }
                }
                List<TestCaseResultDto> fallbackOne = judge0Service.evaluateVerificationRules(
                        allCode, "", true, List.of(), List.of(rule), files
                );
                ruleResults.addAll(fallbackOne);
            }
        } else {
            ruleResults = judge0Service.evaluateVerificationRules(
                    allCode, "", true, request.checklist(), request.verificationRules(), files
            );
        }

        int passed = (int) ruleResults.stream().filter(TestCaseResultDto::passed).count();
        int total = ruleResults.size();
        boolean allPassed = total > 0 && passed == total;
        int score = total == 0 ? 100 : (int) Math.round((passed * 100.0) / total);

        SubmissionResultDto submission = judge0Service.buildSubmissionResult(
                session, allPassed, score, ruleResults, 46, engineMode, sysboxActive ? 240 : 65
        );
        judge0Service.persistExecution(
                session.sandboxId(),
                request.exerciseId() != null ? request.exerciseId() : session.exerciseId(),
                engineMode,
                46,
                allPassed ? 3 : 4,
                allPassed ? "Accepted" : "Wrong Answer",
                sysboxActive ? 240 : 65,
                18432,
                passed,
                Math.max(1, total),
                submission.terminalSummary(),
                "",
                "",
                userId
        );
        return response("verify", submission.terminalSummary(), allPassed ? 0 : 1, state.cwd, engineMode, files, submission, null);
    }

    private LintResult runActDryRun(String cmd, Map<String, String> files) {
        Map.Entry<String, String> wfEntry = files.entrySet().stream()
                .filter(e -> e.getKey().toLowerCase(Locale.ROOT).contains(".github/workflows")
                        && (e.getKey().toLowerCase(Locale.ROOT).endsWith(".yml") || e.getKey().toLowerCase(Locale.ROOT).endsWith(".yaml")))
                .findFirst()
                .orElse(null);
        if (wfEntry == null || wfEntry.getValue().isBlank()) {
            return new LintResult(1, "Error: Could not find any workflow YAML under .github/workflows/");
        }

        String yaml = wfEntry.getValue();
        LintResult lint = runActionLint(files);
        if (lint.exitCode != 0) {
            return new LintResult(1, "act: workflow validation failed before simulation:\n" + lint.output);
        }

        List<String> jobs = new ArrayList<>();
        boolean inJobs = false;
        for (String line : yaml.split("\\R")) {
            if (line.matches("^jobs:\\s*$")) {
                inJobs = true;
                continue;
            }
            if (inJobs) {
                if (line.matches("^[a-zA-Z].*")) {
                    break;
                }
                Matcher jm = Pattern.compile("^  ([a-zA-Z0-9_-]+):\\s*$").matcher(line);
                if (jm.matches()) {
                    jobs.add(jm.group(1));
                }
            }
        }
        if (jobs.isEmpty()) {
            jobs.add("build");
        }

        if (cmd.contains("--list") || cmd.contains("-l")) {
            StringBuilder listOut = new StringBuilder("Stage  Job ID           Job name         Workflow file\n");
            int stage = 0;
            for (String job : jobs) {
                listOut.append(String.format("%-6d %-16s %-16s %s%n", stage++, job, job, wfEntry.getKey()));
            }
            return new LintResult(0, listOut.toString().trim());
        }

        String eventName = cmd.contains("pull_request") ? "pull_request" : "push";
        StringBuilder sim = new StringBuilder();
        sim.append("INFO[0000] Using docker host 'unix:///var/run/docker.sock' (nektos/act dry-run)\n");
        for (String job : jobs) {
            sim.append("[").append(eventName).append("/").append(job).append("] *DRYRUN* Run Checkout & Steps\n");
            sim.append("[").append(eventName).append("/").append(job).append("]   Success - Job '").append(job).append("' simulated cleanly\n");
        }
        sim.append("act summary: ").append(jobs.size()).append(" job(s) validated for event '").append(eventName).append("'.");
        return new LintResult(0, sim.toString());
    }

    private static String runGrep(String args, Map<String, String> files) {
        boolean ignoreCase = args.startsWith("-i ");
        String clean = ignoreCase ? args.substring(3).trim() : args;
        String[] parts = clean.split("\\s+");
        if (parts.length == 0 || parts[0].isBlank()) {
            return "grep: usage grep [-i] <pattern> [file]";
        }
        String needle = stripQuotes(parts[0]);
        String targetFile = parts.length > 1 ? parts[1] : null;
        List<String> matches = new ArrayList<>();
        for (Map.Entry<String, String> entry : files.entrySet()) {
            if (targetFile != null && !entry.getKey().equals(targetFile)) {
                continue;
            }
            String[] lines = entry.getValue().split("\\R");
            for (int i = 0; i < lines.length; i++) {
                boolean matched = ignoreCase
                        ? lines[i].toLowerCase().contains(needle.toLowerCase())
                        : lines[i].contains(needle);
                if (matched) {
                    matches.add(entry.getKey() + ":" + (i + 1) + ": " + lines[i]);
                }
            }
        }
        return matches.isEmpty() ? "(no matches found)" : String.join("\n", matches);
    }

    private static String sliceLines(
            ShellState state,
            String rootDir,
            Map<String, String> files,
            String args,
            boolean fromTop
    ) {
        String[] parts = args.trim().split("\\s+");
        int count = 10;
        String fileArg = parts.length > 0 ? parts[parts.length - 1] : "";
        if (parts.length >= 3 && "-n".equals(parts[0])) {
            try {
                count = Integer.parseInt(parts[1]);
            } catch (NumberFormatException ignored) {
                count = 10;
            }
        }
        String target = normalizePath(state, rootDir, fileArg);
        String content = files.get(target);
        if (content == null) {
            return (fromTop ? "head: " : "tail: ") + target + ": No such file";
        }
        String[] lines = content.split("\\R");
        if (fromTop) {
            return String.join("\n", Arrays.copyOfRange(lines, 0, Math.min(count, lines.length)));
        }
        int start = Math.max(0, lines.length - count);
        return String.join("\n", Arrays.copyOfRange(lines, start, lines.length));
    }

    private static String normalizePath(ShellState state, String rootDir, String rawPath) {
        String cleaned = stripQuotes(rawPath).replaceFirst("^\\./", "");
        if (!state.cwd.equals(rootDir) && state.cwd.startsWith(rootDir + "/")) {
            String rel = state.cwd.substring(rootDir.length() + 1);
            if (!cleaned.startsWith(rel + "/") && !cleaned.contains("/")) {
                return rel + "/" + cleaned;
            }
        }
        return cleaned;
    }

    private static String stripQuotes(String value) {
        if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
            return value.length() >= 2 ? value.substring(1, value.length() - 1) : value;
        }
        return value;
    }

    private TerminalCommandResponse response(
            String cmd,
            String output,
            int exitCode,
            String cwd,
            String engineMode,
            Map<String, String> updatedFiles,
            SubmissionResultDto submission,
            Judge0RunResponse judge0Report
    ) {
        return new TerminalCommandResponse(
                cmd,
                output,
                exitCode,
                cwd,
                engineMode,
                updatedFiles != null ? new LinkedHashMap<>(updatedFiles) : null,
                submission,
                judge0Report,
                Instant.now()
        );
    }

    private static final class ShellState {
        String cwd;
        final List<String> history = new ArrayList<>();
        final Set<String> directories = ConcurrentHashMap.newKeySet();
        final Map<String, String> env = new LinkedHashMap<>();

        ShellState(String initialCwd) {
            this.cwd = initialCwd;
            this.env.put("HOME", "/home/learner");
            this.env.put("SHELL", "/bin/bash");
            this.env.put("PATH", "/usr/local/bin:/usr/bin:/bin");
        }
    }

    private record LintResult(int exitCode, String output) {}
}
