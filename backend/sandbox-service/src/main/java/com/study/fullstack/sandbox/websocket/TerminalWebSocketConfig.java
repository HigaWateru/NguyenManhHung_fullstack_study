package com.study.fullstack.sandbox.websocket;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.sandbox.model.SandboxModels.TerminalCommandRequest;
import com.study.fullstack.sandbox.model.SandboxModels.TerminalCommandResponse;
import com.study.fullstack.sandbox.model.SandboxModels.VerificationRulePayload;
import com.study.fullstack.sandbox.service.SandboxWorkspaceService;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * WebSocket Terminal Handler cho phép kết nối trực tiếp từ Xterm.js trên trình duyệt
 * tới Sandbox Container theo đường dẫn: ws://localhost:8080/ws/sandboxes/{sandboxId}/terminal
 * Hỗ trợ đồng thời giao thức JSON (?protocol=json) và plain-text tương thích ngược.
 */
@Configuration
@EnableWebSocket
public class TerminalWebSocketConfig implements WebSocketConfigurer {

    private final SandboxWorkspaceService sandboxService;
    private final ObjectMapper objectMapper;

    public TerminalWebSocketConfig(SandboxWorkspaceService sandboxService, ObjectMapper objectMapper) {
        this.sandboxService = sandboxService;
        this.objectMapper = objectMapper;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(new SandboxTerminalSocketHandler(sandboxService, objectMapper), "/ws/sandboxes/*/terminal")
                .setAllowedOriginPatterns("*");
    }

    static class SandboxTerminalSocketHandler extends TextWebSocketHandler {
        private final SandboxWorkspaceService sandboxService;
        private final ObjectMapper objectMapper;

        SandboxTerminalSocketHandler(SandboxWorkspaceService sandboxService, ObjectMapper objectMapper) {
            this.sandboxService = sandboxService;
            this.objectMapper = objectMapper;
        }

        @Override
        public void afterConnectionEstablished(WebSocketSession session) throws Exception {
            String sandboxId = extractSandboxId(session.getUri());
            sandboxService.touchSession(sandboxId);
            if (isJsonProtocol(session.getUri())) {
                Map<String, Object> welcome = new LinkedHashMap<>();
                welcome.put("type", "ready");
                welcome.put("sandboxId", sandboxId);
                welcome.put("data", "Đã kết nối Interactive PTY [" + sandboxId + "]. Gõ 'help' để xem các lệnh hỗ trợ.");
                session.sendMessage(new TextMessage(objectMapper.writeValueAsString(welcome)));
                return;
            }
            session.sendMessage(new TextMessage(
                    "Connected to Sandbox PTY [" + sandboxId + "]. Type 'help' for commands.\r\n$ "
            ));
        }

        @Override
        protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
            String sandboxId = extractSandboxId(session.getUri());
            String rawPayload = message.getPayload() == null ? "" : message.getPayload().trim();
            boolean useJson = isJsonProtocol(session.getUri()) || rawPayload.startsWith("{");

            if (useJson) {
                handleJsonMessage(session, sandboxId, rawPayload);
                return;
            }

            TerminalCommandResponse resp = sandboxService.executeTerminalCommand(sandboxId, rawPayload);
            session.sendMessage(new TextMessage(resp.output() + "\r\n" + resp.cwd() + " $ "));
        }

        private void handleJsonMessage(WebSocketSession session, String sandboxId, String rawPayload) throws Exception {
            JsonNode root;
            try {
                root = objectMapper.readTree(rawPayload);
            } catch (Exception ex) {
                sendJson(session, Map.of("type", "error", "data", "Invalid JSON frame: " + ex.getMessage()));
                return;
            }

            String type = root.path("type").asText("command");
            sandboxService.touchSession(sandboxId);

            if ("ping".equalsIgnoreCase(type)) {
                sendJson(session, Map.of("type", "pong"));
                return;
            }
            if ("resize".equalsIgnoreCase(type)) {
                sendJson(session, Map.of(
                        "type", "ack",
                        "cols", root.path("cols").asInt(80),
                        "rows", root.path("rows").asInt(24)
                ));
                return;
            }
            if ("ctrl_c".equalsIgnoreCase(type)) {
                Map<String, Object> cancelFrame = new LinkedHashMap<>();
                cancelFrame.put("type", "output");
                cancelFrame.put("data", "^C");
                cancelFrame.put("exitCode", 130);
                cancelFrame.put("engineMode", "PTY_SIGNAL");
                sendJson(session, cancelFrame);
                return;
            }

            String command = root.path("command").asText("");
            String exerciseId = root.hasNonNull("exerciseId") ? root.get("exerciseId").asText() : null;
            Integer languageId = root.hasNonNull("languageId") ? root.get("languageId").asInt() : null;
            String activeFile = root.hasNonNull("activeFile") ? root.get("activeFile").asText() : null;
            String stdin = root.hasNonNull("stdin") ? root.get("stdin").asText() : null;
            String expectedOutput = root.hasNonNull("expectedOutput") ? root.get("expectedOutput").asText() : null;

            List<String> checklist = root.has("checklist") && root.get("checklist").isArray()
                    ? objectMapper.convertValue(root.get("checklist"), new TypeReference<List<String>>() {})
                    : null;
            List<VerificationRulePayload> rules = root.has("verificationRules") && root.get("verificationRules").isArray()
                    ? objectMapper.convertValue(root.get("verificationRules"), new TypeReference<List<VerificationRulePayload>>() {})
                    : null;
            Map<String, String> files = root.has("files") && root.get("files").isObject()
                    ? objectMapper.convertValue(root.get("files"), new TypeReference<Map<String, String>>() {})
                    : null;

            TerminalCommandResponse resp;
            try {
                resp = sandboxService.executeTerminalCommand(
                        sandboxId,
                        new TerminalCommandRequest(command, exerciseId, checklist, rules, languageId, activeFile, stdin, expectedOutput, files)
                );
            } catch (Exception ex) {
                sendJson(session, Map.of(
                        "type", "error",
                        "data", ex.getMessage() != null ? ex.getMessage() : "Sandbox session error."
                ));
                return;
            }

            Map<String, Object> frame = new LinkedHashMap<>();
            frame.put("type", "output");
            frame.put("command", resp.command());
            frame.put("data", resp.output());
            frame.put("cwd", resp.cwd());
            frame.put("exitCode", resp.exitCode());
            frame.put("engineMode", resp.engineMode());
            if (resp.updatedFiles() != null) {
                frame.put("updatedFiles", resp.updatedFiles());
            }
            if (resp.submission() != null) {
                frame.put("submission", resp.submission());
            }
            if (resp.judge0Report() != null) {
                frame.put("judge0Report", resp.judge0Report());
            }
            sendJson(session, frame);
        }

        private void sendJson(WebSocketSession session, Map<String, Object> payload) throws Exception {
            if (session.isOpen()) {
                session.sendMessage(new TextMessage(objectMapper.writeValueAsString(payload)));
            }
        }

        private boolean isJsonProtocol(URI uri) {
            if (uri == null || uri.getQuery() == null) {
                return false;
            }
            return uri.getQuery().contains("protocol=json");
        }

        private String extractSandboxId(URI uri) {
            if (uri == null || uri.getPath() == null) return "default";
            String[] parts = uri.getPath().split("/");
            for (int i = 0; i < parts.length - 1; i++) {
                if ("sandboxes".equals(parts[i]) && i + 1 < parts.length) {
                    return parts[i + 1];
                }
            }
            return "default";
        }
    }
}

