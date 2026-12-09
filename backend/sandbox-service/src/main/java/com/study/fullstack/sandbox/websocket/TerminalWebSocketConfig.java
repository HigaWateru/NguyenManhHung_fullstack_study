package com.study.fullstack.sandbox.websocket;

import com.study.fullstack.sandbox.model.SandboxModels.TerminalCommandResponse;
import com.study.fullstack.sandbox.service.SandboxWorkspaceService;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;

/**
 * WebSocket Terminal Handler cho phép kết nối trực tiếp từ Xterm.js trên trình duyệt
 * tới Sandbox Container theo đường dẫn: ws://localhost:8080/ws/sandboxes/{sandboxId}/terminal
 */
@Configuration
@EnableWebSocket
public class TerminalWebSocketConfig implements WebSocketConfigurer {

    private final SandboxWorkspaceService sandboxService;

    public TerminalWebSocketConfig(SandboxWorkspaceService sandboxService) {
        this.sandboxService = sandboxService;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(new SandboxTerminalSocketHandler(sandboxService), "/ws/sandboxes/*/terminal")
                .setAllowedOriginPatterns("*");
    }

    static class SandboxTerminalSocketHandler extends TextWebSocketHandler {
        private final SandboxWorkspaceService sandboxService;

        SandboxTerminalSocketHandler(SandboxWorkspaceService sandboxService) {
            this.sandboxService = sandboxService;
        }

        @Override
        public void afterConnectionEstablished(WebSocketSession session) throws Exception {
            String sandboxId = extractSandboxId(session.getUri());
            session.sendMessage(new TextMessage(
                    "Connected to Sandbox PTY [" + sandboxId + "]. Type 'help' for commands.\r\n$ "
            ));
        }

        @Override
        protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
            String sandboxId = extractSandboxId(session.getUri());
            TerminalCommandResponse resp = sandboxService.executeTerminalCommand(sandboxId, message.getPayload());
            session.sendMessage(new TextMessage(resp.output() + "\r\n" + resp.cwd() + " $ "));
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

