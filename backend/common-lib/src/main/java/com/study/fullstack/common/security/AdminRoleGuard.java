package com.study.fullstack.common.security;

import jakarta.servlet.http.HttpServletRequest;

import java.lang.reflect.Method;
import java.security.Principal;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;

/**
 * Cross-service RBAC guard for /api/v1/admin/** endpoints.
 * Works both inside Spring Security (auth-service / Unified JVM) and behind API Gateway
 * in standalone services that do not depend on spring-boot-starter-security.
 */
public final class AdminRoleGuard {

    private AdminRoleGuard() {
    }

    public record AdminActor(UUID actorId, String email, String fullName, String ipAddress) {
    }

    public static AdminActor requireAdmin(HttpServletRequest request) {
        String ipAddress = extractClientIp(request);
        Principal principal = request.getUserPrincipal();

        if (principal != null) {
            boolean isAdmin = request.isUserInRole("ADMIN") || request.isUserInRole("ROLE_ADMIN");
            if (!isAdmin) {
                throw new AdminAccessDeniedException("Tài khoản không có quyền Quản trị viên để thực hiện thao tác này.");
            }
            UUID actorId = tryParseUuid(principal.getName());
            Map<String, Object> attrs = extractTokenAttributes(principal);
            String email = readStringAttr(attrs, "email",
                    readStringAttr(attrs, "preferred_username", "admin@fullstack.local"));
            String fullName = readStringAttr(attrs, "name",
                    readStringAttr(attrs, "fullName", "Platform Administrator"));
            return new AdminActor(actorId, email, fullName, ipAddress);
        }

        String rolesHeader = request.getHeader("X-User-Roles");
        boolean headerAdmin = rolesHeader != null && Arrays.stream(rolesHeader.split(","))
                .map(String::trim)
                .anyMatch(r -> "ROLE_ADMIN".equalsIgnoreCase(r) || "ADMIN".equalsIgnoreCase(r));
        if (!headerAdmin) {
            throw new AdminAccessDeniedException("Tuyến quản trị chỉ dành cho tài khoản Quản trị viên.");
        }

        UUID actorId = tryParseUuid(request.getHeader("X-User-Id"));
        String email = nonBlankOrDefault(request.getHeader("X-User-Email"), "admin@fullstack.local");
        String fullName = nonBlankOrDefault(request.getHeader("X-User-Name"), "Platform Administrator");
        return new AdminActor(actorId, email, fullName, ipAddress);
    }

    public static String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty()) {
                return first;
            }
        }
        String remote = request.getRemoteAddr();
        return (remote != null && !remote.isBlank()) ? remote : "127.0.0.1";
    }

    private static UUID tryParseUuid(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(raw.trim());
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> extractTokenAttributes(Principal principal) {
        try {
            Method method = principal.getClass().getMethod("getTokenAttributes");
            Object result = method.invoke(principal);
            if (result instanceof Map<?, ?> map) {
                return (Map<String, Object>) map;
            }
        } catch (Exception ignored) {
        }
        return Map.of();
    }

    private static String readStringAttr(Map<String, Object> attrs, String key, String fallback) {
        Object value = attrs.get(key);
        if (value instanceof String str && !str.isBlank()) {
            return str.trim();
        }
        return fallback;
    }

    private static String nonBlankOrDefault(String value, String fallback) {
        return (value != null && !value.isBlank()) ? value.trim() : fallback;
    }
}
