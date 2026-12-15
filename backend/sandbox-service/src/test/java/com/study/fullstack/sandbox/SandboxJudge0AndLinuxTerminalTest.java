package com.study.fullstack.sandbox;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.sandbox.model.SandboxModels.*;
import com.study.fullstack.sandbox.service.Judge0ExecutionService;
import com.study.fullstack.sandbox.service.LinuxTerminalService;
import com.study.fullstack.sandbox.service.SandboxWorkspaceService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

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
        assertThat(javaRun.stdout()).contains("Total: 42").contains("x + 1");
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
}
