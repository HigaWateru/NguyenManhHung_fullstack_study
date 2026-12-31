package com.study.fullstack.interview.controller;

import com.study.fullstack.common.security.AdminRoleGuard;
import com.study.fullstack.common.security.AdminRoleGuard.AdminActor;
import com.study.fullstack.interview.service.AdminHiringProfileService;
import com.study.fullstack.interview.service.AdminHiringProfileService.AdminHiringProfileDto;
import com.study.fullstack.interview.service.AdminHiringProfileService.ReviewHiringProfileRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/hiring-profiles")
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class AdminHiringProfileRestController {

    private final AdminHiringProfileService adminHiringProfileService;

    public AdminHiringProfileRestController(AdminHiringProfileService adminHiringProfileService) {
        this.adminHiringProfileService = adminHiringProfileService;
    }

    @GetMapping
    public ResponseEntity<List<AdminHiringProfileDto>> listHiringProfiles(HttpServletRequest request) {
        AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminHiringProfileService.listAllProfiles());
    }

    @PatchMapping("/{profileId}/review")
    public ResponseEntity<AdminHiringProfileDto> reviewHiringProfile(
            @PathVariable String profileId,
            @Valid @RequestBody ReviewHiringProfileRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(adminHiringProfileService.reviewProfile(profileId, body, actor));
    }
}
