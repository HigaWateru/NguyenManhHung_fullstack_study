package com.study.fullstack.auth.controller;

import com.study.fullstack.auth.model.AdminAuthDtos.*;
import com.study.fullstack.auth.service.AdminAuditService;
import com.study.fullstack.auth.service.AdminAuthService;
import com.study.fullstack.common.security.AdminRoleGuard;
import com.study.fullstack.common.security.AdminRoleGuard.AdminActor;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class AdminAuthRestController {

    private final AdminAuthService adminAuthService;
    private final AdminAuditService adminAuditService;

    public AdminAuthRestController(
            AdminAuthService adminAuthService,
            AdminAuditService adminAuditService
    ) {
        this.adminAuthService = adminAuthService;
        this.adminAuditService = adminAuditService;
    }

    @GetMapping("/users")
    public ResponseEntity<List<AdminUserDto>> listUsers(HttpServletRequest request) {
        AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminAuthService.listUsers());
    }

    @PatchMapping("/users/{userId}/role")
    public ResponseEntity<AdminUserDto> changeUserRole(
            @PathVariable UUID userId,
            @Valid @RequestBody ChangeUserRoleRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminAuthService.changeUserRole(userId, body, actor));
    }

    @PatchMapping("/users/{userId}/status")
    public ResponseEntity<AdminUserDto> changeUserStatus(
            @PathVariable UUID userId,
            @Valid @RequestBody ChangeUserStatusRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminAuthService.changeUserStatus(userId, body, actor));
    }

    @PostMapping("/users/{userId}/force-logout")
    public ResponseEntity<ForceLogoutResponse> forceLogoutAll(
            @PathVariable UUID userId,
            @Valid @RequestBody ForceLogoutRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminAuthService.forceLogoutAll(userId, body, actor));
    }

    @GetMapping("/companies")
    public ResponseEntity<List<AdminCompanyDto>> listCompanies(HttpServletRequest request) {
        AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminAuthService.listCompanies());
    }

    @PatchMapping("/companies/{companyId}/verification")
    public ResponseEntity<AdminCompanyDto> verifyCompany(
            @PathVariable UUID companyId,
            @Valid @RequestBody VerifyCompanyRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminAuthService.verifyCompany(companyId, body, actor));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<List<AdminAuditLogDto>> listAuditLogs(
            @RequestParam(required = false) String targetType,
            HttpServletRequest request
    ) {
        AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminAuditService.listLogs(targetType));
    }
}
