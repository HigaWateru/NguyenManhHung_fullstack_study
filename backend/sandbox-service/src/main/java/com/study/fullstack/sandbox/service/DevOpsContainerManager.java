package com.study.fullstack.sandbox.service;

import com.study.fullstack.sandbox.model.SandboxModels.SandboxSessionDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

/**
 * Manages ephemeral Sysbox-isolated DevOps containers (no --privileged flag allowed)
 * with CPU/RAM/PID limits and automatic workspace file synchronization for docker exec.
 * Falls back cleanly when Docker or the Sysbox runtime is not installed on the host.
 */
@Component
public class DevOpsContainerManager {

    private static final int EXEC_TIMEOUT_SECONDS = 15;
    private static final int MAX_OUTPUT_BYTES = 128 * 1024;
    private static final Duration RUNTIME_CACHE_TTL = Duration.ofMinutes(2);

    private final Map<String, ManagedContainer> activeContainers = new ConcurrentHashMap<>();

    @Value("${app.devops-pty.enabled:true}")
    private boolean enabled = true;

    @Value("${app.devops-pty.runtime:sysbox-runc}")
    private String runtime = "sysbox-runc";

    @Value("${app.devops-pty.image:fullstack-devops-sandbox:latest}")
    private String image = "fullstack-devops-sandbox:latest";

    @Value("${app.devops-pty.cpus:1.0}")
    private double cpus = 1.0;

    @Value("${app.devops-pty.memory-mb:512}")
    private int memoryMb = 512;

    @Value("${app.devops-pty.pids-limit:128}")
    private int pidsLimit = 128;

    @Value("${app.devops-pty.idle-timeout-minutes:20}")
    private int idleTimeoutMinutes = 20;

    private volatile Boolean cachedRuntimeReady;
    private volatile Instant runtimeCheckedAt = Instant.EPOCH;

    public List<String> buildContainerStartCommand(String sandboxId, Path hostWorkspaceDir) {
        String safeId = sanitizeId(sandboxId);
        double clampedCpus = Math.max(0.25, Math.min(1.0, cpus));
        int clampedMemMb = Math.max(128, Math.min(1024, memoryMb));
        int clampedPids = Math.max(32, Math.min(256, pidsLimit));
        String safeRuntime = (runtime == null || runtime.isBlank()) ? "sysbox-runc" : runtime.trim();

        List<String> cmd = new ArrayList<>();
        cmd.add("docker");
        cmd.add("run");
        cmd.add("-d");
        cmd.add("--rm");
        cmd.add("--name");
        cmd.add("fs-pty-" + safeId);
        cmd.add("--runtime=" + safeRuntime);
        cmd.add("--cpus=" + formatCpu(clampedCpus));
        cmd.add("--memory=" + clampedMemMb + "m");
        cmd.add("--pids-limit=" + clampedPids);
        cmd.add("--user=1000:1000");
        cmd.add("--label=fullstack.sandbox.id=" + safeId);
        cmd.add("-v");
        cmd.add(hostWorkspaceDir.toAbsolutePath() + ":/workspace");
        cmd.add("-w");
        cmd.add("/workspace");
        cmd.add(image);
        cmd.add("sleep");
        cmd.add("infinity");

        // Hard security invariant: DevOps PTY containers must NEVER run with --privileged
        if (cmd.contains("--privileged")) {
            throw new IllegalStateException("Security violation: --privileged is forbidden for DevOps PTY containers.");
        }
        return List.copyOf(cmd);
    }

    public boolean isSysboxRuntimeReady() {
        if (!enabled) {
            return false;
        }
        Instant now = Instant.now();
        Boolean cached = cachedRuntimeReady;
        if (cached != null && Duration.between(runtimeCheckedAt, now).compareTo(RUNTIME_CACHE_TTL) < 0) {
            return cached;
        }
        boolean ready = probeSysboxAndImage();
        cachedRuntimeReady = ready;
        runtimeCheckedAt = now;
        return ready;
    }

    public Optional<ContainerExecResult> ensureContainerAndExec(SandboxSessionDto session, String command) {
        if (!isSysboxRuntimeReady()) {
            return Optional.empty();
        }
        String sandboxId = session.sandboxId();
        try {
            ManagedContainer managed = ensureStarted(session);
            syncFilesToHost(session.files(), managed.workspaceDir());

            List<String> execCmd = List.of(
                    "docker", "exec",
                    "-w", "/workspace",
                    managed.containerName(),
                    "bash", "-lc", command
            );
            ExecOutcome outcome = runProcess(execCmd, EXEC_TIMEOUT_SECONDS);
            Map<String, String> updatedFiles = syncFilesFromHost(managed.workspaceDir(), session.files());
            session.files().clear();
            session.files().putAll(updatedFiles);

            return Optional.of(new ContainerExecResult(
                    outcome.exitCode(),
                    outcome.output(),
                    updatedFiles,
                    "SYSBOX_DOCKER_PTY"
            ));
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    public void destroyContainer(String sandboxId) {
        ManagedContainer managed = activeContainers.remove(sandboxId);
        if (managed == null) {
            return;
        }
        try {
            runProcess(List.of("docker", "rm", "-f", managed.containerName()), 5);
        } catch (Exception ignored) {
        }
        deleteRecursively(managed.workspaceDir());
    }

    public int getIdleTimeoutMinutes() {
        return Math.max(1, idleTimeoutMinutes);
    }

    public String getRuntimeName() {
        return (runtime == null || runtime.isBlank()) ? "sysbox-runc" : runtime.trim();
    }

    public int getActiveContainerCount() {
        return activeContainers.size();
    }

    private ManagedContainer ensureStarted(SandboxSessionDto session) throws IOException, InterruptedException {
        ManagedContainer existing = activeContainers.get(session.sandboxId());
        if (existing != null) {
            return existing;
        }
        Path tempDir = Files.createTempDirectory("fs-pty-ws-" + sanitizeId(session.sandboxId()) + "-");
        syncFilesToHost(session.files(), tempDir);

        String containerName = "fs-pty-" + sanitizeId(session.sandboxId());
        List<String> startCmd = buildContainerStartCommand(session.sandboxId(), tempDir);
        ExecOutcome startOutcome = runProcess(startCmd, 15);
        if (startOutcome.exitCode() != 0) {
            deleteRecursively(tempDir);
            throw new IllegalStateException("Không thể khởi tạo container Sysbox: " + startOutcome.output());
        }
        ManagedContainer created = new ManagedContainer(containerName, tempDir);
        activeContainers.put(session.sandboxId(), created);
        return created;
    }

    private boolean probeSysboxAndImage() {
        try {
            ExecOutcome info = runProcess(
                    List.of("docker", "info", "--format", "{{json .Runtimes}}"),
                    3
            );
            if (info.exitCode() != 0) {
                return false;
            }
            String lower = info.output().toLowerCase(Locale.ROOT);
            if (!lower.contains(getRuntimeName().toLowerCase(Locale.ROOT))) {
                return false;
            }
            ExecOutcome img = runProcess(List.of("docker", "image", "inspect", image), 3);
            return img.exitCode() == 0;
        } catch (Exception ex) {
            return false;
        }
    }

    private static void syncFilesToHost(Map<String, String> files, Path hostDir) throws IOException {
        if (files == null) {
            return;
        }
        for (Map.Entry<String, String> entry : files.entrySet()) {
            String rel = entry.getKey().replace('\\', '/').replaceAll("^/+", "");
            if (rel.isBlank() || rel.contains("..")) {
                continue;
            }
            Path target = hostDir.resolve(rel).normalize();
            if (!target.startsWith(hostDir)) {
                continue;
            }
            if (target.getParent() != null) {
                Files.createDirectories(target.getParent());
            }
            Files.writeString(target, entry.getValue() == null ? "" : entry.getValue(), StandardCharsets.UTF_8);
        }
    }

    private static Map<String, String> syncFilesFromHost(Path hostDir, Map<String, String> fallback) {
        Map<String, String> synced = new LinkedHashMap<>();
        try (Stream<Path> walk = Files.walk(hostDir, 6)) {
            walk.filter(Files::isRegularFile).forEach(path -> {
                try {
                    if (Files.size(path) > 512 * 1024) {
                        return;
                    }
                    String rel = hostDir.relativize(path).toString().replace('\\', '/');
                    synced.put(rel, Files.readString(path, StandardCharsets.UTF_8));
                } catch (IOException ignored) {
                }
            });
        } catch (IOException ex) {
            return new LinkedHashMap<>(fallback);
        }
        return synced.isEmpty() ? new LinkedHashMap<>(fallback) : synced;
    }

    private static ExecOutcome runProcess(List<String> command, int timeoutSeconds)
            throws IOException, InterruptedException {
        ProcessBuilder pb = new ProcessBuilder(command);
        pb.redirectErrorStream(true);
        Process process = pb.start();
        ByteArrayOutputStream outputBuf = new ByteArrayOutputStream();
        Thread reader = new Thread(() -> {
            byte[] buf = new byte[4096];
            try (InputStream in = process.getInputStream()) {
                int n;
                while ((n = in.read(buf)) != -1) {
                    int remaining = MAX_OUTPUT_BYTES - outputBuf.size();
                    if (remaining > 0) {
                        outputBuf.write(buf, 0, Math.min(n, remaining));
                    }
                }
            } catch (IOException ignored) {
            }
        }, "sysbox-docker-reader");
        reader.setDaemon(true);
        reader.start();

        boolean finished = process.waitFor(timeoutSeconds, TimeUnit.SECONDS);
        if (!finished) {
            process.destroyForcibly();
            process.waitFor(1, TimeUnit.SECONDS);
            reader.join(300);
            return new ExecOutcome(124, "Command timed out after " + timeoutSeconds + "s.");
        }
        reader.join(500);
        return new ExecOutcome(process.exitValue(), outputBuf.toString(StandardCharsets.UTF_8).trim());
    }

    private static String sanitizeId(String sandboxId) {
        String cleaned = (sandboxId == null ? "default" : sandboxId)
                .replaceAll("[^a-zA-Z0-9_-]", "");
        return cleaned.isBlank() ? "default" : cleaned.substring(0, Math.min(cleaned.length(), 40));
    }

    private static String formatCpu(double value) {
        if (Math.abs(value - Math.rint(value)) < 1e-6) {
            return String.valueOf((int) Math.rint(value));
        }
        return String.format(Locale.ROOT, "%.2f", value);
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

    private record ManagedContainer(String containerName, Path workspaceDir) {}

    private record ExecOutcome(int exitCode, String output) {}

    public record ContainerExecResult(
            int exitCode,
            String output,
            Map<String, String> updatedFiles,
            String engineMode
    ) {}
}
