package com.study.fullstack.sandbox.controller;

import com.study.fullstack.sandbox.model.SandboxModels.*;
import com.study.fullstack.sandbox.service.SandboxWorkspaceService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;
import java.util.Map;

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
    public ResponseEntity<SandboxSessionDto> createSandbox(@RequestBody CreateSandboxRequest request) {
        SandboxSessionDto created = sandboxService.createSession(request);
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

    @PostMapping("/{sandboxId}/judge0/run")
    public ResponseEntity<Judge0RunResponse> runJudge0(
            @PathVariable String sandboxId,
            @RequestBody Judge0RunRequest request
    ) {
        return ResponseEntity.ok(sandboxService.runJudge0(sandboxId, request));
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
}
