package com.study.fullstack.sandbox.service;

import org.springframework.stereotype.Component;

import java.sql.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Bộ thực thi SQL cô lập trong bộ nhớ (Ephemeral H2 MODE=PostgreSQL) dành cho Sandbox Web IDE.
 * Mỗi lượt chạy tạo một database tạm riêng biệt, thực thi thật DDL/DML/Transaction/SELECT
 * và hủy ngay sau khi đóng kết nối (không bao giờ chạm tới PostgreSQL của hệ thống).
 */
@Component
public class SqlSandboxExecutor {

    private static final int MAX_STATEMENTS = 50;
    private static final int MAX_ROWS_PER_QUERY = 200;
    private static final int QUERY_TIMEOUT_SECONDS = 3;
    private static final int MAX_OUTPUT_CHARS = 16_000;

    private static final Pattern DANGEROUS_SQL_PATTERN = Pattern.compile(
            "\\b(CREATE\\s+ALIAS|LINKED\\s+TABLE|CSVREAD|CSVWRITE|FILE_READ|FILE_WRITE|RUNSCRIPT|SCRIPT\\s+TO|BACKUP\\s+TO|SHUTDOWN)\\b|\\bCALL\\s+[A-Za-z_]",
            Pattern.CASE_INSENSITIVE
    );

    public SqlExecutionResult execute(String sqlScript) {
        if (sqlScript == null || sqlScript.isBlank()) {
            return new SqlExecutionResult(
                    6,
                    "SQL Error",
                    0,
                    0,
                    "",
                    "ERROR: Không có câu lệnh SQL nào để thực thi.",
                    "Error: Empty SQL script."
            );
        }

        long startNs = System.nanoTime();
        List<String> statements = splitSqlStatements(sqlScript);
        if (statements.isEmpty()) {
            return new SqlExecutionResult(
                    6,
                    "SQL Error",
                    0,
                    0,
                    "",
                    "ERROR: Không tìm thấy câu lệnh SQL hợp lệ (chỉ có chú thích).",
                    "Error: No executable SQL statements found."
            );
        }

        if (statements.size() > MAX_STATEMENTS) {
            return new SqlExecutionResult(
                    6,
                    "SQL Error",
                    0,
                    0,
                    "",
                    "ERROR: Vượt quá giới hạn " + MAX_STATEMENTS + " câu lệnh SQL trong một lượt chạy Sandbox.",
                    "Error: Statement limit exceeded."
            );
        }

        for (String stmtSql : statements) {
            String stripped = stripCommentsAndLiterals(stmtSql);
            if (DANGEROUS_SQL_PATTERN.matcher(stripped).find()) {
                return new SqlExecutionResult(
                        6,
                        "SQL Error",
                        0,
                        0,
                        "",
                        "ERROR: Câu lệnh bị từ chối bởi chính sách bảo mật Sandbox SQL.",
                        "SecurityError: Disallowed SQL construct in sandbox execution."
                );
            }
        }

        String dbName = "sqlsbx_" + UUID.randomUUID().toString().replace("-", "");
        String jdbcUrl = "jdbc:h2:mem:" + dbName
                + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=0";

        List<String> queryOutputs = new ArrayList<>();
        List<String> statusOutputs = new ArrayList<>();

        try (Connection conn = DriverManager.getConnection(jdbcUrl, "sa", "")) {
            for (int i = 0; i < statements.size(); i++) {
                String rawStmt = statements.get(i).trim();
                String normalizedUpper = stripCommentsAndLiterals(rawStmt)
                        .trim()
                        .replaceAll("\\s+", " ")
                        .toUpperCase(Locale.ROOT);

                if (normalizedUpper.equals("BEGIN")
                        || normalizedUpper.equals("BEGIN TRANSACTION")
                        || normalizedUpper.equals("BEGIN WORK")
                        || normalizedUpper.equals("START TRANSACTION")) {
                    conn.setAutoCommit(false);
                    statusOutputs.add("BEGIN");
                    continue;
                }

                if (normalizedUpper.equals("COMMIT")
                        || normalizedUpper.equals("COMMIT TRANSACTION")
                        || normalizedUpper.equals("COMMIT WORK")) {
                    if (!conn.getAutoCommit()) {
                        conn.commit();
                        conn.setAutoCommit(true);
                    }
                    statusOutputs.add("COMMIT");
                    continue;
                }

                if (normalizedUpper.equals("ROLLBACK")
                        || normalizedUpper.equals("ROLLBACK TRANSACTION")
                        || normalizedUpper.equals("ROLLBACK WORK")) {
                    if (!conn.getAutoCommit()) {
                        conn.rollback();
                        conn.setAutoCommit(true);
                    }
                    statusOutputs.add("ROLLBACK");
                    continue;
                }

                String execSql = normalizePostgresDialect(rawStmt);
                try (Statement stmt = conn.createStatement()) {
                    stmt.setQueryTimeout(QUERY_TIMEOUT_SECONDS);
                    stmt.setMaxRows(MAX_ROWS_PER_QUERY);

                    boolean hasResultSet = stmt.execute(execSql);
                    if (hasResultSet) {
                        try (ResultSet rs = stmt.getResultSet()) {
                            queryOutputs.add(formatResultSet(rs));
                        }
                    } else {
                        int updateCount = stmt.getUpdateCount();
                        statusOutputs.add(formatCommandStatus(normalizedUpper, updateCount));
                    }
                } catch (SQLException sqlEx) {
                    int elapsedMs = (int) Math.max(5, (System.nanoTime() - startNs) / 1_000_000L);
                    String errMsg = sqlEx.getMessage() != null ? sqlEx.getMessage() : "SQL execution failed";
                    return new SqlExecutionResult(
                            6,
                            "SQL Error",
                            elapsedMs,
                            24576,
                            truncateOutput(String.join("\n\n", queryOutputs)),
                            errMsg,
                            "SQL Error at statement #" + (i + 1) + ": " + errMsg
                    );
                }
            }

            if (!conn.getAutoCommit()) {
                conn.commit();
                conn.setAutoCommit(true);
            }
        } catch (SQLException connEx) {
            int elapsedMs = (int) Math.max(5, (System.nanoTime() - startNs) / 1_000_000L);
            String errMsg = connEx.getMessage() != null ? connEx.getMessage() : "Failed to initialize SQL sandbox";
            return new SqlExecutionResult(6, "SQL Error", elapsedMs, 0, "", errMsg, errMsg);
        }

        int elapsedMs = (int) Math.max(8, (System.nanoTime() - startNs) / 1_000_000L);
        String finalStdout = !queryOutputs.isEmpty()
                ? String.join("\n\n", queryOutputs)
                : (!statusOutputs.isEmpty() ? String.join("\n", statusOutputs) : "QUERY EXECUTED SUCCESSFULLY");

        return new SqlExecutionResult(
                3,
                "Accepted",
                elapsedMs,
                28672,
                truncateOutput(finalStdout),
                "",
                ""
        );
    }

    private static String normalizePostgresDialect(String sql) {
        StringBuilder out = new StringBuilder(sql.length());
        int i = 0;
        int n = sql.length();

        while (i < n) {
            char ch = sql.charAt(i);
            // Preserve string literals & quoted identifiers verbatim
            if (ch == '\'' || ch == '"') {
                char quote = ch;
                out.append(ch);
                i++;
                while (i < n) {
                    char qch = sql.charAt(i);
                    out.append(qch);
                    i++;
                    if (qch == quote) {
                        if (i < n && sql.charAt(i) == quote) {
                            out.append(sql.charAt(i));
                            i++;
                        } else {
                            break;
                        }
                    }
                }
                continue;
            }
            // Preserve line comments
            if (ch == '-' && i + 1 < n && sql.charAt(i + 1) == '-') {
                int end = sql.indexOf('\n', i);
                if (end < 0) end = n;
                out.append(sql, i, end);
                i = end;
                continue;
            }
            // Preserve block comments
            if (ch == '/' && i + 1 < n && sql.charAt(i + 1) == '*') {
                int end = sql.indexOf("*/", i + 2);
                end = end < 0 ? n : end + 2;
                out.append(sql, i, end);
                i = end;
                continue;
            }

            int nextSpecial = findNextSpecialToken(sql, i);
            String chunk = sql.substring(i, nextSpecial);
            chunk = chunk.replaceAll("(?i)\\bCREATE\\s+TEMP\\s+TABLE\\b", "CREATE TEMPORARY TABLE");
            chunk = chunk.replaceAll("(?i)\\bJSONB\\b", "JSON");
            chunk = chunk.replaceAll("(?i)\\bTIMESTAMPTZ\\b", "TIMESTAMP WITH TIME ZONE");
            chunk = chunk.replaceAll("(?i)\\bEXPLAIN\\s*\\([^)]*\\)", "EXPLAIN ANALYZE");
            out.append(chunk);
            i = nextSpecial;
        }
        return out.toString();
    }

    private static int findNextSpecialToken(String sql, int start) {
        for (int i = start; i < sql.length(); i++) {
            char ch = sql.charAt(i);
            if (ch == '\'' || ch == '"') return i;
            if (ch == '-' && i + 1 < sql.length() && sql.charAt(i + 1) == '-') return i;
            if (ch == '/' && i + 1 < sql.length() && sql.charAt(i + 1) == '*') return i;
        }
        return sql.length();
    }

    private static List<String> splitSqlStatements(String script) {
        List<String> result = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        boolean inSingle = false;
        boolean inDouble = false;
        boolean inLineComment = false;
        boolean inBlockComment = false;

        int n = script.length();
        for (int i = 0; i < n; i++) {
            char ch = script.charAt(i);
            char next = i + 1 < n ? script.charAt(i + 1) : '\0';

            if (inLineComment) {
                current.append(ch);
                if (ch == '\n') {
                    inLineComment = false;
                }
                continue;
            }

            if (inBlockComment) {
                current.append(ch);
                if (ch == '*' && next == '/') {
                    current.append('/');
                    i++;
                    inBlockComment = false;
                }
                continue;
            }

            if (inSingle) {
                current.append(ch);
                if (ch == '\'') {
                    if (next == '\'') {
                        current.append('\'');
                        i++;
                    } else {
                        inSingle = false;
                    }
                }
                continue;
            }

            if (inDouble) {
                current.append(ch);
                if (ch == '"') {
                    if (next == '"') {
                        current.append('"');
                        i++;
                    } else {
                        inDouble = false;
                    }
                }
                continue;
            }

            if (ch == '-' && next == '-') {
                inLineComment = true;
                current.append("--");
                i++;
                continue;
            }
            if (ch == '/' && next == '*') {
                inBlockComment = true;
                current.append("/*");
                i++;
                continue;
            }
            if (ch == '\'') {
                inSingle = true;
                current.append(ch);
                continue;
            }
            if (ch == '"') {
                inDouble = true;
                current.append(ch);
                continue;
            }

            if (ch == ';') {
                addIfExecutable(result, current.toString());
                current.setLength(0);
            } else {
                current.append(ch);
            }
        }

        addIfExecutable(result, current.toString());
        return result;
    }

    private static void addIfExecutable(List<String> target, String candidate) {
        String trimmed = candidate.trim();
        if (trimmed.isEmpty()) return;
        String withoutComments = stripCommentsOnly(trimmed).trim();
        if (!withoutComments.isEmpty()) {
            target.add(trimmed);
        }
    }

    private static String stripCommentsOnly(String sql) {
        StringBuilder sb = new StringBuilder();
        boolean inSingle = false;
        boolean inDouble = false;
        boolean inLineComment = false;
        boolean inBlockComment = false;

        int n = sql.length();
        for (int i = 0; i < n; i++) {
            char ch = sql.charAt(i);
            char next = i + 1 < n ? sql.charAt(i + 1) : '\0';

            if (inLineComment) {
                if (ch == '\n') {
                    inLineComment = false;
                    sb.append('\n');
                }
                continue;
            }
            if (inBlockComment) {
                if (ch == '*' && next == '/') {
                    inBlockComment = false;
                    i++;
                    sb.append(' ');
                }
                continue;
            }
            if (inSingle) {
                sb.append(ch);
                if (ch == '\'' && next == '\'') {
                    sb.append('\'');
                    i++;
                } else if (ch == '\'') {
                    inSingle = false;
                }
                continue;
            }
            if (inDouble) {
                sb.append(ch);
                if (ch == '"' && next == '"') {
                    sb.append('"');
                    i++;
                } else if (ch == '"') {
                    inDouble = false;
                }
                continue;
            }
            if (ch == '-' && next == '-') {
                inLineComment = true;
                i++;
                continue;
            }
            if (ch == '/' && next == '*') {
                inBlockComment = true;
                i++;
                continue;
            }
            if (ch == '\'') inSingle = true;
            else if (ch == '"') inDouble = true;
            sb.append(ch);
        }
        return sb.toString();
    }

    private static String stripCommentsAndLiterals(String sql) {
        StringBuilder sb = new StringBuilder();
        boolean inSingle = false;
        boolean inDouble = false;
        boolean inLineComment = false;
        boolean inBlockComment = false;

        int n = sql.length();
        for (int i = 0; i < n; i++) {
            char ch = sql.charAt(i);
            char next = i + 1 < n ? sql.charAt(i + 1) : '\0';

            if (inLineComment) {
                if (ch == '\n') {
                    inLineComment = false;
                    sb.append('\n');
                }
                continue;
            }
            if (inBlockComment) {
                if (ch == '*' && next == '/') {
                    inBlockComment = false;
                    i++;
                    sb.append(' ');
                }
                continue;
            }
            if (inSingle) {
                if (ch == '\'' && next == '\'') {
                    i++;
                } else if (ch == '\'') {
                    inSingle = false;
                    sb.append(' ');
                }
                continue;
            }
            if (inDouble) {
                if (ch == '"' && next == '"') {
                    i++;
                } else if (ch == '"') {
                    inDouble = false;
                    sb.append(' ');
                }
                continue;
            }
            if (ch == '-' && next == '-') {
                inLineComment = true;
                i++;
                continue;
            }
            if (ch == '/' && next == '*') {
                inBlockComment = true;
                i++;
                continue;
            }
            if (ch == '\'') {
                inSingle = true;
                continue;
            }
            if (ch == '"') {
                inDouble = true;
                continue;
            }
            sb.append(ch);
        }
        return sb.toString();
    }

    private static String formatResultSet(ResultSet rs) throws SQLException {
        ResultSetMetaData meta = rs.getMetaData();
        int colCount = meta.getColumnCount();
        String[] headers = new String[colCount];
        int[] widths = new int[colCount];
        for (int c = 0; c < colCount; c++) {
            String label = meta.getColumnLabel(c + 1);
            headers[c] = (label != null && !label.isBlank()) ? label : ("col" + (c + 1));
            widths[c] = headers[c].length();
        }

        List<String[]> rows = new ArrayList<>();
        while (rs.next()) {
            String[] row = new String[colCount];
            for (int c = 0; c < colCount; c++) {
                String val = rs.getString(c + 1);
                row[c] = val != null ? val : "NULL";
                widths[c] = Math.max(widths[c], row[c].length());
            }
            rows.add(row);
        }

        StringBuilder sb = new StringBuilder();
        // Header row
        for (int c = 0; c < colCount; c++) {
            if (c > 0) sb.append(" | ");
            sb.append(padRight(headers[c], widths[c], c == colCount - 1));
        }
        sb.append("\n");
        // Divider row
        for (int c = 0; c < colCount; c++) {
            if (c > 0) sb.append("-+-");
            sb.append("-".repeat(Math.max(1, widths[c])));
        }
        sb.append("\n");
        // Data rows
        for (String[] row : rows) {
            for (int c = 0; c < colCount; c++) {
                if (c > 0) sb.append(" | ");
                sb.append(padRight(row[c], widths[c], c == colCount - 1));
            }
            sb.append("\n");
        }
        sb.append("(").append(rows.size()).append(rows.size() == 1 ? " row)" : " rows)");
        return sb.toString();
    }

    private static String padRight(String value, int width, boolean isLastCol) {
        if (isLastCol || value.length() >= width) {
            return value;
        }
        return value + " ".repeat(width - value.length());
    }

    private static String formatCommandStatus(String normalizedUpper, int updateCount) {
        if (normalizedUpper.startsWith("INSERT")) {
            return "INSERT 0 " + Math.max(0, updateCount);
        }
        if (normalizedUpper.startsWith("UPDATE")) {
            return "UPDATE " + Math.max(0, updateCount);
        }
        if (normalizedUpper.startsWith("DELETE")) {
            return "DELETE " + Math.max(0, updateCount);
        }
        if (normalizedUpper.startsWith("CREATE INDEX")) {
            return "CREATE INDEX";
        }
        if (normalizedUpper.startsWith("CREATE TEMP") || normalizedUpper.startsWith("CREATE TABLE")) {
            return "CREATE TABLE";
        }
        return "Statement executed OK";
    }

    private static String truncateOutput(String text) {
        if (text == null) return "";
        if (text.length() <= MAX_OUTPUT_CHARS) return text;
        return text.substring(0, MAX_OUTPUT_CHARS) + "\n... [output truncated at " + MAX_OUTPUT_CHARS + " chars]";
    }

    public record SqlExecutionResult(
            int statusId,
            String statusLabel,
            int timeMs,
            int memoryKb,
            String stdout,
            String stderr,
            String compileOutput
    ) {}
}
