package com.study.fullstack.sandbox;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.sandbox.model.SandboxModels.*;
import com.study.fullstack.sandbox.service.DevOpsContainerManager;
import com.study.fullstack.sandbox.service.Judge0ExecutionService;
import com.study.fullstack.sandbox.service.LinuxTerminalService;
import com.study.fullstack.sandbox.service.LocalJavaSandboxExecutor;
import com.study.fullstack.sandbox.service.SandboxWorkspaceService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SandboxJudge0AndLinuxTerminalTest {

    private SandboxWorkspaceService workspaceService;

    @BeforeEach
    void setUp() {
        ObjectMapper mapper = new ObjectMapper();
        Judge0ExecutionService judge0 = new Judge0ExecutionService(
                mapper,
                (lessonSlug, payload) -> Map.of("status", "RECORDED"),
                null
        );
        LinuxTerminalService terminal = new LinuxTerminalService(judge0);
        workspaceService = new SandboxWorkspaceService(
                (lessonSlug, payload) -> Map.of("status", "RECORDED"),
                judge0,
                terminal,
                null,
                null,
                mapper
        );
    }

    @Test
    void runsJudge0ExerciseWithVerificationRulesAndProgressSync() {
        SandboxSessionDto session = workspaceService.createSession(new CreateSandboxRequest(
                "java-core-deep-dive",
                "java-gradle",
                Map.of("Main.java", """
                        import java.util.concurrent.locks.ReentrantReadWriteLock;
                        public class Main {
                            public static void main(String[] args) {
                                ReentrantReadWriteLock lock = new ReentrantReadWriteLock();
                                lock.readLock().lock();
                                try {
                                    System.out.println("Cache value: fullstack-study-auth");
                                } finally {
                                    lock.readLock().unlock();
                                }
                            }
                        }
                        """),
                "ex-java-1",
                "JUDGE0_EXECUTION"
        ));

        Judge0RunResponse run = workspaceService.runJudge0(session.sandboxId(), new Judge0RunRequest(
                "ex-java-1",
                "Main.java",
                91,
                "",
                session.files(),
                List.of("Dùng ReentrantReadWriteLock"),
                List.of(
                        new VerificationRulePayload("Dùng ReentrantReadWriteLock", "CONTAINS_ALL", "ReentrantReadWriteLock&&finally", null),
                        new VerificationRulePayload("In ra Cache value", "STDOUT_CONTAINS", "Cache value: fullstack-study-auth", null)
                ),
                "Cache value: fullstack-study-auth"
        ));

        assertThat(run.statusId()).isEqualTo(3);
        assertThat(run.passedCases()).isEqualTo(2);
        assertThat(run.submission()).isNotNull();
        assertThat(run.submission().allPassed()).isTrue();
        assertThat(run.submission().score()).isEqualTo(100);
    }

    @Test
    void executesStatefulLinuxShellAndDevOpsLintersWithFileSync() {
        SandboxSessionDto session = workspaceService.createSession(new CreateSandboxRequest(
                "docker-containerization",
                "linux-devops",
                Map.of("Dockerfile", """
                        FROM eclipse-temurin:21-jdk-alpine AS builder
                        WORKDIR /app
                        FROM eclipse-temurin:21-jre-alpine
                        WORKDIR /app
                        USER appuser
                        ENTRYPOINT ["java", "-jar", "app.jar"]
                        """),
                "ex-devops-docker-1",
                "DEVOPS_PTY_SANDBOX"
        ));

        TerminalCommandResponse touchRes = workspaceService.executeTerminalCommand(
                session.sandboxId(),
                "touch notes.txt"
        );
        assertThat(touchRes.exitCode()).isEqualTo(0);
        assertThat(touchRes.updatedFiles()).containsKey("notes.txt");

        TerminalCommandResponse echoRes = workspaceService.executeTerminalCommand(
                session.sandboxId(),
                "echo \"hello linux\" > notes.txt"
        );
        assertThat(echoRes.updatedFiles().get("notes.txt")).contains("hello linux");

        TerminalCommandResponse grepRes = workspaceService.executeTerminalCommand(
                session.sandboxId(),
                "grep hello notes.txt"
        );
        assertThat(grepRes.output()).contains("notes.txt:1: hello linux");

        TerminalCommandResponse lintRes = workspaceService.executeTerminalCommand(
                session.sandboxId(),
                "hadolint Dockerfile"
        );
        assertThat(lintRes.exitCode()).isEqualTo(0);
        assertThat(lintRes.output()).contains("0 errors");

        TerminalCommandResponse verifyRes = workspaceService.executeTerminalCommand(
                session.sandboxId(),
                new TerminalCommandRequest(
                        "verify",
                        "ex-devops-docker-1",
                        List.of("Non-root USER", "hadolint pass"),
                        List.of(
                                new VerificationRulePayload("Non-root USER", "CONTAINS_ALL", "USER appuser", null),
                                new VerificationRulePayload("Pass hadolint", "LINUX_LINT", "hadolint", "hadolint Dockerfile")
                        ),
                        46,
                        "Dockerfile",
                        "",
                        "",
                        null
                )
        );
        assertThat(verifyRes.exitCode()).isEqualTo(0);
        assertThat(verifyRes.submission()).isNotNull();
        assertThat(verifyRes.submission().allPassed()).isTrue();
    }

    @Test
    void extractsConcatenatedAndExpressionPrintStatementsInFallbackMode() {
        SandboxSessionDto javaSession = workspaceService.createSession(new CreateSandboxRequest(
                "java-core-deep-dive",
                "java-gradle",
                Map.of("Main.java", """
                        public class Main {
                            public static void main(String[] args) {
                                int x = 42;
                                System.out.println("Total: " + 42);
                                System.out.println(x + 1);
                            }
                        }
                        """),
                null,
                "JUDGE0_EXECUTION"
        ));

        Judge0RunResponse javaRun = workspaceService.runJudge0(javaSession.sandboxId(), new Judge0RunRequest(
                null, "Main.java", 91, "", javaSession.files(), List.of("In ra kết quả"), List.of(), ""
        ));
        assertThat(javaRun.statusId()).isEqualTo(3);
        assertThat(javaRun.engineMode()).isEqualTo("LOCAL_JDK21_SANDBOX");
        assertThat(javaRun.stdout()).contains("Total: 42").contains("43");
        assertThat(javaRun.submission()).isNotNull();
        assertThat(javaRun.submission().terminalSummary()).contains("BUILD SUCCESSFUL");

        SandboxSessionDto tsSession = workspaceService.createSession(new CreateSandboxRequest(
                "javascript-typescript",
                "node-ts",
                Map.of("index.ts", """
                        const count: number = 3;
                        console.log("Items: " + 3);
                        console.info(count);
                        """),
                null,
                "JUDGE0_EXECUTION"
        ));

        Judge0RunResponse tsRun = workspaceService.runJudge0(tsSession.sandboxId(), new Judge0RunRequest(
                null, "index.ts", 94, "", tsSession.files(), List.of(), List.of(), ""
        ));
        assertThat(tsRun.statusId()).isEqualTo(3);
        assertThat(tsRun.stdout()).contains("Items: 3").contains("count");
    }

    @Test
    void preservesVietnameseUtf8OutputInLocalJdk21Sandbox() {
        SandboxSessionDto javaSession = workspaceService.createSession(new CreateSandboxRequest(
                "java-core-deep-dive",
                "java-gradle",
                Map.of("Main.java", """
                        public class Main {
                            public static void main(String[] args) {
                                System.out.println("In ra tạm thời");
                                System.out.println("Xin chào Tiếng Việt: đ, ă, â, ê, ô, ơ, ư");
                            }
                        }
                        """),
                null,
                "JUDGE0_EXECUTION"
        ));

        Judge0RunResponse javaRun = workspaceService.runJudge0(javaSession.sandboxId(), new Judge0RunRequest(
                null, "Main.java", 91, "", javaSession.files(), List.of("In ra tiếng Việt"), List.of(), ""
        ));
        assertThat(javaRun.statusId()).isEqualTo(3);
        assertThat(javaRun.engineMode()).isEqualTo("LOCAL_JDK21_SANDBOX");
        assertThat(javaRun.stdout())
                .contains("In ra tạm thời")
                .contains("Xin chào Tiếng Việt: đ, ă, â, ê, ô, ơ, ư")
                .doesNotContain("?");
    }

    @Test
    void executesMultiRowInsertAndTransactionsInIsolatedSqlSandbox() {
        SandboxSessionDto multiRowSession = workspaceService.createSession(new CreateSandboxRequest(
                "transactions-isolation-locking",
                "java-gradle",
                Map.of("queries/wallet_transfer.sql", """
                        CREATE TEMP TABLE wallets (id INT PRIMARY KEY, balance INT NOT NULL);
                        INSERT INTO wallets
                        VALUES
                          (1, 100000),
                          (2, 100000);

                        SELECT * FROM wallets;
                        """),
                "ex-sql-lock-1",
                "JUDGE0_EXECUTION"
        ));

        Judge0RunResponse multiRowRun = workspaceService.runJudge0(multiRowSession.sandboxId(), new Judge0RunRequest(
                "ex-sql-lock-1",
                "queries/wallet_transfer.sql",
                82,
                "",
                multiRowSession.files(),
                List.of(),
                List.of(),
                "id | balance\n1  | 550000"
        ));

        assertThat(multiRowRun.statusId()).isEqualTo(3);
        assertThat(multiRowRun.engineMode()).isEqualTo("SQL_SANDBOX_PG");
        assertThat(multiRowRun.stdout())
                .contains("1  | 100000")
                .contains("2  | 100000")
                .contains("(2 rows)")
                .doesNotContain("550000");

        SandboxSessionDto txSession = workspaceService.createSession(new CreateSandboxRequest(
                "transactions-isolation-locking",
                "java-gradle",
                Map.of("queries/wallet_transfer.sql", """
                        CREATE TEMP TABLE wallets (id INT PRIMARY KEY, balance INT NOT NULL);
                        INSERT INTO wallets VALUES (1, 500000), (2, 200000);

                        BEGIN;
                        SELECT balance FROM wallets WHERE id = 1 FOR UPDATE;
                        UPDATE wallets
                        SET balance = balance - 150000
                        WHERE id = 1 AND balance >= 150000;
                        COMMIT;

                        SELECT id, balance FROM wallets ORDER BY id;
                        """),
                "ex-sql-lock-1",
                "JUDGE0_EXECUTION"
        ));

        Judge0RunResponse txRun = workspaceService.runJudge0(txSession.sandboxId(), new Judge0RunRequest(
                "ex-sql-lock-1",
                "queries/wallet_transfer.sql",
                82,
                "",
                txSession.files(),
                List.of("Bao khối BEGIN ... COMMIT", "Khóa dòng SELECT ... FOR UPDATE", "Kiểm tra điều kiện số dư"),
                List.of(
                        new VerificationRulePayload("Bao khối BEGIN ... COMMIT", "CONTAINS_ALL", "BEGIN&&COMMIT", null),
                        new VerificationRulePayload("Khóa dòng SELECT ... FOR UPDATE", "CONTAINS_ALL", "FOR UPDATE", null),
                        new VerificationRulePayload("Kiểm tra điều kiện số dư balance >=", "CONTAINS_ALL", "balance >=", null)
                ),
                ""
        ));

        assertThat(txRun.statusId()).isEqualTo(3);
        assertThat(txRun.stdout())
                .contains("1  | 350000")
                .contains("2  | 200000")
                .contains("(2 rows)");
        assertThat(txRun.submission()).isNotNull();
        assertThat(txRun.submission().allPassed()).isTrue();
        assertThat(txRun.submission().score()).isEqualTo(100);
    }

    @Test
    void handlesSqlRollbackExplainErrorsAndSecurityGuardrails() {
        SandboxSessionDto rollbackSession = workspaceService.createSession(new CreateSandboxRequest(
                "index-query-optimization",
                "java-gradle",
                Map.of("queries/test.sql", """
                        CREATE TEMP TABLE items (id INT PRIMARY KEY, name VARCHAR(50));
                        INSERT INTO items VALUES (1, 'keep');
                        BEGIN;
                        INSERT INTO items VALUES (2, 'discard');
                        ROLLBACK;
                        SELECT id, name FROM items;

                        CREATE INDEX idx_items_name ON items (name DESC);
                        EXPLAIN SELECT id, name FROM items WHERE name = 'keep';
                        """),
                null,
                "JUDGE0_EXECUTION"
        ));

        Judge0RunResponse rollbackRun = workspaceService.runJudge0(rollbackSession.sandboxId(), new Judge0RunRequest(
                null, "queries/test.sql", 82, "", rollbackSession.files(), List.of(), List.of(), ""
        ));
        assertThat(rollbackRun.statusId()).isEqualTo(3);
        assertThat(rollbackRun.stdout())
                .contains("1  | keep")
                .contains("(1 row)")
                .doesNotContain("discard");

        SandboxSessionDto badSqlSession = workspaceService.createSession(new CreateSandboxRequest(
                "transactions-isolation-locking",
                "java-gradle",
                Map.of("queries/bad.sql", "SELECT * FROM non_existent_table;"),
                null,
                "JUDGE0_EXECUTION"
        ));
        Judge0RunResponse badSqlRun = workspaceService.runJudge0(badSqlSession.sandboxId(), new Judge0RunRequest(
                null, "queries/bad.sql", 82, "", badSqlSession.files(), List.of(), List.of(), ""
        ));
        assertThat(badSqlRun.statusId()).isEqualTo(6);
        assertThat(badSqlRun.stderr()).isNotBlank();

        SandboxSessionDto blockedSqlSession = workspaceService.createSession(new CreateSandboxRequest(
                "transactions-isolation-locking",
                "java-gradle",
                Map.of("queries/sec.sql", "SELECT * FROM FILE_READ('/etc/passwd');"),
                null,
                "JUDGE0_EXECUTION"
        ));
        Judge0RunResponse blockedSqlRun = workspaceService.runJudge0(blockedSqlSession.sandboxId(), new Judge0RunRequest(
                null, "queries/sec.sql", 82, "", blockedSqlSession.files(), List.of(), List.of(), ""
        ));
        assertThat(blockedSqlRun.statusId()).isEqualTo(6);
    }

    @Test
    void executesRealJdk21CodeWithStdinErrorsAndSecurityPolicy() {
        LocalJavaSandboxExecutor executor = new LocalJavaSandboxExecutor();
        assertThat(executor.isAvailable()).isTrue();

        LocalJavaSandboxExecutor.JavaExecResult ok = executor.execute(
                Map.of("Main.java", """
                        import java.util.Scanner;
                        public class Main {
                            public static void main(String[] args) {
                                Scanner sc = new Scanner(System.in);
                                String name = sc.hasNextLine() ? sc.nextLine() : "World";
                                System.out.println("Hello, " + name + "!");
                            }
                        }
                        """),
                "Main.java",
                "JDK21\n"
        );
        assertThat(ok.statusId()).isEqualTo(3);
        assertThat(ok.stdout()).isEqualTo("Hello, JDK21!");

        LocalJavaSandboxExecutor.JavaExecResult compileErr = executor.execute(
                Map.of("Main.java", """
                        public class Main {
                            public static void main(String[] args) {
                                int x = "not-an-int";
                            }
                        }
                        """),
                "Main.java",
                ""
        );
        assertThat(compileErr.statusId()).isEqualTo(6);
        assertThat(compileErr.compileOutput()).contains("incompatible types");

        LocalJavaSandboxExecutor.JavaExecResult runtimeErr = executor.execute(
                Map.of("Main.java", """
                        public class Main {
                            public static void main(String[] args) {
                                int z = 1 / 0;
                                System.out.println(z);
                            }
                        }
                        """),
                "Main.java",
                ""
        );
        assertThat(runtimeErr.statusId()).isEqualTo(11);
        assertThat(runtimeErr.stderr()).contains("ArithmeticException");

        LocalJavaSandboxExecutor.JavaExecResult blocked = executor.execute(
                Map.of("Main.java", """
                        public class Main {
                            public static void main(String[] args) throws Exception {
                                Runtime.getRuntime().exec("whoami");
                            }
                        }
                        """),
                "Main.java",
                ""
        );
        assertThat(blocked.statusId()).isEqualTo(6);
        assertThat(blocked.statusLabel()).isEqualTo("Security Policy Violation");
    }

    @Test
    void runsJudge0BatchTestCasesAndHandlesCallbackPayload() {
        SandboxSessionDto session = workspaceService.createSession(new CreateSandboxRequest(
                "java-core-deep-dive",
                "java-gradle",
                Map.of("Main.java", """
                        import java.util.Scanner;
                        public class Main {
                            public static void main(String[] args) {
                                Scanner sc = new Scanner(System.in);
                                int a = sc.nextInt();
                                int b = sc.nextInt();
                                System.out.println(a + b);
                            }
                        }
                        """),
                "ex-java-sum",
                "JUDGE0_EXECUTION"
        ));

        Judge0BatchRunResponse batch = workspaceService.runJudge0Batch(session.sandboxId(), new Judge0BatchRunRequest(
                "ex-java-sum",
                "Main.java",
                91,
                session.files(),
                List.of(
                        new BatchTestCaseInput("Case 1", "2 3\n", "5"),
                        new BatchTestCaseInput("Case 2", "10 -4\n", "6")
                )
        ));
        assertThat(batch.engineMode()).isEqualTo("LOCAL_JDK21_SANDBOX");
        assertThat(batch.passedCases()).isEqualTo(2);
        assertThat(batch.totalCases()).isEqualTo(2);
        assertThat(batch.score()).isEqualTo(100);

        String encodedOut = Base64.getEncoder().encodeToString("OK".getBytes(StandardCharsets.UTF_8));
        Map<String, Object> cb = workspaceService.handleJudge0Callback(
                new Judge0CallbackPayload("tok-1", batch.executionId(), 3, "Accepted", encodedOut, "", "", "0.04", 12000),
                "local-judge0-dev-token"
        );
        assertThat(cb.get("acknowledged")).isEqualTo(true);
        assertThat(cb.get("statusId")).isEqualTo(3);
    }

    @Test
    void enforcesSysboxSecurityFlagsWithoutPrivilegedAndRunsActAndDevOpsVerify() {
        DevOpsContainerManager manager = new DevOpsContainerManager();
        List<String> startCmd = manager.buildContainerStartCommand("sbx-devops-1", Path.of("workspace-tmp"));
        assertThat(startCmd)
                .contains("--runtime=sysbox-runc")
                .contains("--cpus=1")
                .contains("--memory=512m")
                .contains("--pids-limit=128")
                .contains("--user=1000:1000")
                .doesNotContain("--privileged");

        SandboxSessionDto session = workspaceService.createSession(new CreateSandboxRequest(
                "ci-cd-pipelines",
                "linux-devops",
                Map.of(".github/workflows/ci.yml", """
                        name: CI
                        on: [push]
                        jobs:
                          build-test:
                            runs-on: ubuntu-latest
                            steps:
                              - uses: actions/checkout@v4
                              - run: ./gradlew test
                        """),
                "ex-devops-ci-1",
                "DEVOPS_PTY_SANDBOX"
        ));

        TerminalCommandResponse actRes = workspaceService.executeTerminalCommand(session.sandboxId(), "act -n");
        assertThat(actRes.exitCode()).isEqualTo(0);
        assertThat(actRes.output()).contains("build-test").contains("DRYRUN");

        TerminalCommandResponse actList = workspaceService.executeTerminalCommand(session.sandboxId(), "act --list");
        assertThat(actList.exitCode()).isEqualTo(0);
        assertThat(actList.output()).contains("build-test");

        TerminalCommandResponse verifyRes = workspaceService.verifyDevOps(
                session.sandboxId(),
                new DevOpsVerifyRequest(
                        "ex-devops-ci-1",
                        List.of("actionlint pass", "act ready"),
                        List.of(
                                new VerificationRulePayload("actionlint pass", "LINUX_LINT", "actionlint", "actionlint .github/workflows/ci.yml"),
                                new VerificationRulePayload("act ready", "LINUX_LINT", "act", "act -n")
                        ),
                        session.files()
                )
        );
        assertThat(verifyRes.exitCode()).isEqualTo(0);
        assertThat(verifyRes.submission()).isNotNull();
        assertThat(verifyRes.submission().allPassed()).isTrue();
    }

    @Test
    void cleansUpIdleSessionsPastTwentyMinutesWhileKeepingActiveOnes() {
        SandboxSessionDto stale = workspaceService.createSession(new CreateSandboxRequest(
                "docker-containerization", "linux-devops", Map.of("Dockerfile", "FROM alpine:3.20"), null, "DEVOPS_PTY_SANDBOX"
        ));
        SandboxSessionDto fresh = workspaceService.createSession(new CreateSandboxRequest(
                "docker-containerization", "linux-devops", Map.of("Dockerfile", "FROM alpine:3.20"), null, "DEVOPS_PTY_SANDBOX"
        ));

        Instant now = Instant.now();
        workspaceService.setLastActivityForTesting(stale.sandboxId(), now.minus(21, ChronoUnit.MINUTES));
        workspaceService.setLastActivityForTesting(fresh.sandboxId(), now.minus(5, ChronoUnit.MINUTES));

        int cleaned = workspaceService.cleanupIdleSessions(now);
        assertThat(cleaned).isEqualTo(1);
        assertThat(workspaceService.getSession(fresh.sandboxId()).sandboxId()).isEqualTo(fresh.sandboxId());
    }

    @Test
    void deletesWorkspaceFileAndTracksOwnerUserIdWhileBlockingLastFileDelete() {
        UUID customOwner = UUID.fromString("22222222-2222-2222-2222-222222222202");
        SandboxSessionDto session = workspaceService.createSession(new CreateSandboxRequest(
                "java-core-deep-dive",
                "java-gradle",
                Map.of(
                        "Main.java", "public class Main { public static void main(String[] a) {} }",
                        "Helper.java", "class Helper {}"
                ),
                null,
                "JUDGE0_EXECUTION"
        ), customOwner);

        assertThat(workspaceService.getSessionOwnerId(session.sandboxId())).isEqualTo(customOwner);

        SandboxSessionDto afterDelete = workspaceService.deleteFile(session.sandboxId(), "Helper.java");
        assertThat(afterDelete.files()).containsKey("Main.java").doesNotContainKey("Helper.java");

        assertThatThrownBy(() -> workspaceService.deleteFile(session.sandboxId(), "Main.java"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("tệp cuối cùng");
    }
}
