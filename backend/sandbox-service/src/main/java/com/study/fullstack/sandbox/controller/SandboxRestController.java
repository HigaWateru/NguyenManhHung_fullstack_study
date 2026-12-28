package com.study.fullstack.sandbox.controller;

import com.study.fullstack.sandbox.model.SandboxModels.*;
import com.study.fullstack.sandbox.service.SandboxWorkspaceService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/sandboxes")
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class SandboxRestController {

    private final SandboxWorkspaceService sandboxService;

    public SandboxRestController(SandboxWorkspaceService sandboxService) {
        this.sandboxService = sandboxService;
    }

    @GetMapping("/runtime-status")
    public ResponseEntity<SandboxRuntimeStatusDto> getRuntimeStatus() {
        return ResponseEntity.ok(sandboxService.getRuntimeStatus());
    }

    @PostMapping
    public ResponseEntity<SandboxSessionDto> createSandbox(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @RequestBody CreateSandboxRequest request
    ) {
        SandboxSessionDto created = sandboxService.createSession(request, parseUserIdOrNull(headerUserId));
        return ResponseEntity
                .created(URI.create("/api/v1/sandboxes/" + created.sandboxId()))
                .body(created);
    }

    @GetMapping("/{sandboxId}")
    public ResponseEntity<SandboxSessionDto> getSandbox(@PathVariable String sandboxId) {
        return ResponseEntity.ok(sandboxService.getSession(sandboxId));
    }

    @GetMapping("/{sandboxId}/files")
    public ResponseEntity<Map<String, String>> getSandboxFiles(@PathVariable String sandboxId) {
        return ResponseEntity.ok(sandboxService.getSession(sandboxId).files());
    }

    @PutMapping("/{sandboxId}/files")
    public ResponseEntity<SandboxSessionDto> updateSandboxFile(
            @PathVariable String sandboxId,
            @RequestBody UpdateFileRequest request
    ) {
        return ResponseEntity.ok(sandboxService.upsertFile(sandboxId, request));
    }

    @DeleteMapping("/{sandboxId}/files")
    public ResponseEntity<SandboxSessionDto> deleteSandboxFile(
            @PathVariable String sandboxId,
            @RequestParam("path") String path
    ) {
        return ResponseEntity.ok(sandboxService.deleteFile(sandboxId, path));
    }

    @PostMapping("/{sandboxId}/judge0/run")
    public ResponseEntity<Judge0RunResponse> runJudge0(
            @PathVariable String sandboxId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @RequestBody Judge0RunRequest request
    ) {
        return ResponseEntity.ok(sandboxService.runJudge0(sandboxId, request, parseUserIdOrNull(headerUserId)));
    }

    @PostMapping("/{sandboxId}/judge0/batch")
    public ResponseEntity<Judge0BatchRunResponse> runJudge0Batch(
            @PathVariable String sandboxId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @RequestBody Judge0BatchRunRequest request
    ) {
        return ResponseEntity.ok(sandboxService.runJudge0Batch(sandboxId, request, parseUserIdOrNull(headerUserId)));
    }

    @PutMapping("/judge0/callback")
    public ResponseEntity<Map<String, Object>> judge0Callback(
            @RequestHeader(value = "X-Auth-Token", required = false) String authToken,
            @RequestBody Judge0CallbackPayload payload
    ) {
        return ResponseEntity.ok(sandboxService.handleJudge0Callback(payload, authToken));
    }

    @PostMapping("/{sandboxId}/verify")
    public ResponseEntity<TerminalCommandResponse> verifyDevOps(
            @PathVariable String sandboxId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @RequestBody DevOpsVerifyRequest request
    ) {
        return ResponseEntity.ok(sandboxService.verifyDevOps(sandboxId, request, parseUserIdOrNull(headerUserId)));
    }

    @GetMapping("/{sandboxId}/executions")
    public ResponseEntity<List<SandboxExecutionHistoryDto>> getExecutions(@PathVariable String sandboxId) {
        return ResponseEntity.ok(sandboxService.getExecutionHistory(sandboxId));
    }

    @PostMapping("/{sandboxId}/terminal")
    public ResponseEntity<TerminalCommandResponse> executeCommand(
            @PathVariable String sandboxId,
            @RequestBody TerminalCommandRequest request
    ) {
        return ResponseEntity.ok(sandboxService.executeTerminalCommand(sandboxId, request));
    }

    @PostMapping("/{sandboxId}/submissions")
    public ResponseEntity<SubmissionResultDto> submitWorkspace(@PathVariable String sandboxId) {
        SubmissionResultDto result = sandboxService.evaluateWorkspace(sandboxId);
        return ResponseEntity
                .created(URI.create("/api/v1/sandboxes/" + sandboxId + "/submissions/" + result.submissionId()))
                .body(result);
    }

    @DeleteMapping("/{sandboxId}")
    public ResponseEntity<Void> deleteSandbox(@PathVariable String sandboxId) {
        sandboxService.deleteSession(sandboxId);
        return ResponseEntity.noContent().build();
    }

    private static UUID parseUserIdOrNull(String rawHeader) {
        if (rawHeader == null || rawHeader.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(rawHeader.trim());
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
