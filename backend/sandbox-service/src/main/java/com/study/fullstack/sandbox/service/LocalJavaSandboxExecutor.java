package com.study.fullstack.sandbox.service;

import org.springframework.stereotype.Component;

import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Isolated local JDK 21 compiler & executor used when Judge0 CE (:2358) is unavailable
 * or returns an infrastructure error (e.g. Docker Desktop WSL2 cgroup isolate failure).
 * Framework snippets (Spring/Jakarta/Hibernate/Lombok) or files without main() are skipped
 * so they can keep using the rule-based evaluator.
 */
@Component
public class LocalJavaSandboxExecutor {

    private static final int MAX_TIMEOUT_SECONDS = 5;
    private static final int MAX_OUTPUT_BYTES = 64 * 1024;

    private static final Pattern PACKAGE_PATTERN = Pattern.compile(
            "(?m)^\\s*package\\s+([a-zA-Z_][a-zA-Z0-9_.]*)\\s*;"
    );
    private static final Pattern PUBLIC_TYPE_PATTERN = Pattern.compile(
            "(?m)\\bpublic\\s+(?:final\\s+|abstract\\s+)?(?:class|interface|enum|record)\\s+([a-zA-Z_][a-zA-Z0-9_]*)"
    );
    private static final Pattern MAIN_METHOD_PATTERN = Pattern.compile(
            "(?s)\\bpublic\\s+static\\s+void\\s+main\\s*\\(\\s*String\\s*(?:\\[\\s*\\]|\\.\\.\\.)\\s*\\w*\\s*\\)"
    );

    private static final List<String> BLOCKED_APIS = List.of(
            "Runtime.getRuntime",
            "ProcessBuilder",
            "java.nio.file.",
            "java.io.File",
            "java.net.",
            "System.exit",
            "Class.forName",
            "sun.misc.Unsafe",
            "java.lang.reflect.",
            "javax.script."
    );

    private static final List<String> FRAMEWORK_MARKERS = List.of(
            "org.springframework.",
            "jakarta.",
            "org.hibernate.",
            "io.micrometer.",
            "lombok."
    );

    public boolean isAvailable() {
        return ToolProvider.getSystemJavaCompiler() != null;
    }

    public boolean isFrameworkSnippet(Map<String, String> files) {
        if (files == null || files.isEmpty()) {
            return true;
        }
        boolean hasJavaFile = false;
        boolean hasMain = false;
        for (Map.Entry<String, String> entry : files.entrySet()) {
            if (!entry.getKey().toLowerCase(Locale.ROOT).endsWith(".java")) {
                continue;
            }
            hasJavaFile = true;
            String content = entry.getValue() == null ? "" : entry.getValue();
            for (String marker : FRAMEWORK_MARKERS) {
                if (content.contains(marker)) {
                    return true;
                }
            }
            if (MAIN_METHOD_PATTERN.matcher(content).find()) {
                hasMain = true;
            }
        }
        return !hasJavaFile || !hasMain;
    }

    public Optional<String> detectSecurityViolation(Map<String, String> files) {
        if (files == null) {
            return Optional.empty();
        }
        for (Map.Entry<String, String> entry : files.entrySet()) {
            if (!entry.getKey().toLowerCase(Locale.ROOT).endsWith(".java")) {
                continue;
            }
            String content = stripComments(entry.getValue() == null ? "" : entry.getValue());
            for (String blocked : BLOCKED_APIS) {
                if (content.contains(blocked)) {
                    return Optional.of("Security Policy Violation: cấm sử dụng API '" + blocked
                            + "' trong " + entry.getKey() + ".");
                }
            }
        }
        return Optional.empty();
    }

    public JavaExecResult execute(Map<String, String> files, String activeFile, String stdin) {
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) {
            return new JavaExecResult(
                    6,
                    "Compilation Error",
                    0,
                    0,
                    "",
                    "",
                    "JDK 21 compiler (ToolProvider.getSystemJavaCompiler) không khả dụng trong runtime hiện tại."
            );
        }

        Optional<String> violation = detectSecurityViolation(files);
        if (violation.isPresent()) {
            return new JavaExecResult(
                    6,
                    "Security Policy Violation",
                    0,
                    0,
                    "",
                    violation.get(),
                    violation.get()
            );
        }

        Path tempRoot = null;
        try {
            tempRoot = Files.createTempDirectory("fs-java-sbx-");
            Path srcDir = tempRoot.resolve("src");
            Path outDir = tempRoot.resolve("out");
            Files.createDirectories(srcDir);
            Files.createDirectories(outDir);

            List<Path> sourcePaths = new ArrayList<>();
            Map<Path, String> sourceByPath = new LinkedHashMap<>();
            String preferredMainClass = null;
            String fallbackMainClass = null;

            for (Map.Entry<String, String> entry : files.entrySet()) {
                if (!entry.getKey().toLowerCase(Locale.ROOT).endsWith(".java")) {
                    continue;
                }
                String content = entry.getValue() == null ? "" : entry.getValue();
                String pkg = extractGroup(PACKAGE_PATTERN, content);
                String className = resolveClassName(entry.getKey(), content);
                Path targetDir = (pkg != null && !pkg.isBlank())
                        ? srcDir.resolve(pkg.replace('.', '/'))
                        : srcDir;
                Files.createDirectories(targetDir);
                Path javaFile = targetDir.resolve(className + ".java");
                Files.writeString(javaFile, content, StandardCharsets.UTF_8);
                sourcePaths.add(javaFile);
                sourceByPath.put(javaFile, content);

                if (MAIN_METHOD_PATTERN.matcher(content).find()) {
                    String fqn = (pkg != null && !pkg.isBlank()) ? pkg + "." + className : className;
                    if (entry.getKey().equals(activeFile)) {
                        preferredMainClass = fqn;
                    } else if (fallbackMainClass == null) {
                        fallbackMainClass = fqn;
                    }
                }
            }

            if (sourcePaths.isEmpty()) {
                return new JavaExecResult(
                        6,
                        "Compilation Error",
                        0,
                        0,
                        "",
                        "",
                        "Không tìm thấy tệp .java nào để biên dịch."
                );
            }

            String mainClass = preferredMainClass != null ? preferredMainClass : fallbackMainClass;
            if (mainClass == null) {
                return new JavaExecResult(
                        6,
                        "Compilation Error",
                        0,
                        0,
                        "",
                        "",
                        "Không tìm thấy phương thức public static void main(String[] args)."
                );
            }

            long startNanos = System.nanoTime();
            DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
            boolean compiledOk;
            try (StandardJavaFileManager fileManager = compiler.getStandardFileManager(
                    diagnostics, Locale.ENGLISH, StandardCharsets.UTF_8
            )) {
                Iterable<? extends JavaFileObject> units = fileManager.getJavaFileObjectsFromPaths(sourcePaths);
                List<String> options = List.of("-encoding", "UTF-8", "-d", outDir.toString());
                compiledOk = Boolean.TRUE.equals(
                        compiler.getTask(null, fileManager, diagnostics, options, null, units).call()
                );
            }

            if (!compiledOk) {
                int compileMs = (int) Math.max(1, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startNanos));
                StringBuilder compileErrors = new StringBuilder();
                for (Diagnostic<? extends JavaFileObject> diag : diagnostics.getDiagnostics()) {
                    String sourceName = diag.getSource() != null ? Path.of(diag.getSource().getName()).getFileName().toString() : "source";
                    compileErrors.append(sourceName)
                            .append(":")
                            .append(diag.getLineNumber())
                            .append(": ")
                            .append(diag.getKind().name().toLowerCase(Locale.ROOT))
                            .append(": ")
                            .append(diag.getMessage(Locale.ENGLISH))
                            .append("\n");
                }
                return new JavaExecResult(
                        6,
                        "Compilation Error",
                        compileMs,
                        16384,
                        "",
                        "",
                        compileErrors.toString().trim()
                );
            }

            String javaBin = Path.of(System.getProperty("java.home"), "bin", "java").toString();
            List<String> cmd = List.of(
                    javaBin,
                    "-Xmx128m",
                    "-XX:+UseSerialGC",
                    "-Dfile.encoding=UTF-8",
                    "-Dstdout.encoding=UTF-8",
                    "-Dstderr.encoding=UTF-8",
                    "-Dsun.stdout.encoding=UTF-8",
                    "-Dsun.stderr.encoding=UTF-8",
                    "-Dstdin.encoding=UTF-8",
                    "-cp",
                    outDir.toString(),
                    mainClass
            );

            ProcessBuilder pb = new ProcessBuilder(cmd);
            pb.directory(tempRoot.toFile());
            long execStart = System.nanoTime();
            Process process = pb.start();

            ByteArrayOutputStream stdoutBuf = new ByteArrayOutputStream();
            ByteArrayOutputStream stderrBuf = new ByteArrayOutputStream();

            Thread outReader = new Thread(() -> drainLimited(process.getInputStream(), stdoutBuf), "sbx-java-out");
            Thread errReader = new Thread(() -> drainLimited(process.getErrorStream(), stderrBuf), "sbx-java-err");
            outReader.setDaemon(true);
            errReader.setDaemon(true);
            outReader.start();
            errReader.start();

            if (stdin != null && !stdin.isEmpty()) {
                try (OutputStream procIn = process.getOutputStream()) {
                    procIn.write(stdin.getBytes(StandardCharsets.UTF_8));
                    procIn.flush();
                } catch (IOException ignored) {
                    // Process may exit early before reading stdin
                }
            } else {
                try {
                    process.getOutputStream().close();
                } catch (IOException ignored) {
                }
            }

            boolean finished = process.waitFor(MAX_TIMEOUT_SECONDS, TimeUnit.SECONDS);
            if (!finished) {
                process.destroyForcibly();
                process.waitFor(1, TimeUnit.SECONDS);
                joinQuietly(outReader);
                joinQuietly(errReader);
                int elapsedMs = (int) TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - execStart);
                return new JavaExecResult(
                        5,
                        "Time Limit Exceeded",
                        elapsedMs,
                        65536,
                        stdoutBuf.toString(StandardCharsets.UTF_8).trim(),
                        "Chương trình vượt quá giới hạn thời gian " + MAX_TIMEOUT_SECONDS + " giây.",
                        ""
                );
            }

            joinQuietly(outReader);
            joinQuietly(errReader);
            int elapsedMs = (int) Math.max(1, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - execStart));
            int exitCode = process.exitValue();
            String stdout = stdoutBuf.toString(StandardCharsets.UTF_8).trim();
            String stderr = stderrBuf.toString(StandardCharsets.UTF_8).trim();

            if (exitCode != 0) {
                return new JavaExecResult(
                        11,
                        "Runtime Error",
                        elapsedMs,
                        32768,
                        stdout,
                        stderr.isBlank() ? "Process exited with code " + exitCode : stderr,
                        ""
                );
            }

            return new JavaExecResult(
                    3,
                    "Accepted",
                    elapsedMs,
                    28672,
                    stdout,
                    stderr,
                    ""
            );
        } catch (Exception ex) {
            return new JavaExecResult(
                    11,
                    "Runtime Error",
                    0,
                    0,
                    "",
                    "Lỗi thực thi JDK 21 Sandbox: " + ex.getMessage(),
                    ""
            );
        } finally {
            deleteRecursively(tempRoot);
        }
    }

    private static String resolveClassName(String filePath, String content) {
        String publicName = extractGroup(PUBLIC_TYPE_PATTERN, content);
        if (publicName != null && !publicName.isBlank()) {
            return publicName;
        }
        String fileName = filePath.replace('\\', '/');
        int slash = fileName.lastIndexOf('/');
        String base = slash >= 0 ? fileName.substring(slash + 1) : fileName;
        if (base.toLowerCase(Locale.ROOT).endsWith(".java")) {
            base = base.substring(0, base.length() - 5);
        }
        return base.isBlank() ? "Main" : base;
    }

    private static String extractGroup(Pattern pattern, String text) {
        Matcher m = pattern.matcher(text);
        return m.find() ? m.group(1) : null;
    }

    private static void drainLimited(InputStream in, ByteArrayOutputStream target) {
        byte[] buffer = new byte[4096];
        try {
            int read;
            while ((read = in.read(buffer)) != -1) {
                int remaining = MAX_OUTPUT_BYTES - target.size();
                if (remaining > 0) {
                    target.write(buffer, 0, Math.min(read, remaining));
                }
            }
        } catch (IOException ignored) {
        }
    }

    private static void joinQuietly(Thread t) {
        try {
            t.join(500);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static String stripComments(String src) {
        // Strip block comments and line comments to reduce false positives in security scan
        String noBlock = src.replaceAll("(?s)/\\*.*?\\*/", " ");
        return noBlock.replaceAll("(?m)//.*$", " ");
    }

    private static void deleteRecursively(Path root) {
        if (root == null || !Files.exists(root)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(root)) {
            walk.sorted(Comparator.reverseOrder()).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (IOException ignored) {
                }
            });
        } catch (IOException ignored) {
        }
    }

    public record JavaExecResult(
            int statusId,
            String statusLabel,
            int timeMs,
            int memoryKb,
            String stdout,
            String stderr,
            String compileOutput
    ) {}
}
