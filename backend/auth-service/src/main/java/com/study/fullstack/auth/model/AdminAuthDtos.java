package com.study.fullstack.auth.model;

import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.Map;

public final class AdminAuthDtos {

    private AdminAuthDtos() {
    }

    public record AdminUserDto(
            String id,
            String email,
            String fullName,
            String headline,
            String role,
            String status,
            String companyName,
            int failedLoginAttempts,
            int activeSessions,
            List<String> oauthProviders,
            String onboardingTargetRole,
            String onboardingLevel,
            String lastLoginAt,
            String createdAt
    ) {
    }

    public record ChangeUserRoleRequest(
            @NotBlank(message = "Vai trò mới không được để trống.") String role,
            @NotBlank(message = "Lý do thay đổi không được để trống.") String reason
    ) {
    }

    public record ChangeUserStatusRequest(
            @NotBlank(message = "Trạng thái mới không được để trống.") String status,
            @NotBlank(message = "Lý do thay đổi không được để trống.") String reason
    ) {
    }

    public record ForceLogoutRequest(
            @NotBlank(message = "Lý do ép đăng xuất không được để trống.") String reason
    ) {
    }

    public record ForceLogoutResponse(
            String userId,
            int revokedSessions,
            int activeSessions
    ) {
    }

    public record AdminCompanyDto(
            String id,
            String name,
            String domain,
            String ownerEmail,
            String ownerName,
            String verificationStatus,
            String createdAt,
            String reviewedReason
    ) {
    }

    public record VerifyCompanyRequest(
            @NotBlank(message = "Trạng thái xác minh không được để trống.") String status,
            @NotBlank(message = "Lý do duyệt hoặc từ chối không được để trống.") String reason
    ) {
    }

    public record AdminAuditLogDto(
            String id,
            String actorEmail,
            String actorName,
            String action,
            String targetType,
            String targetLabel,
            String reason,
            Map<String, Object> beforeSnapshot,
            Map<String, Object> afterSnapshot,
            String ipAddress,
            String createdAt
    ) {
    }
}
