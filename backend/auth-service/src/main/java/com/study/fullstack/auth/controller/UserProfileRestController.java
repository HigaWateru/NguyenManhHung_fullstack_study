package com.study.fullstack.auth.controller;

import com.study.fullstack.auth.model.AuthDtos.AuthUserDto;
import com.study.fullstack.auth.model.AuthDtos.ChangePasswordRequest;
import com.study.fullstack.auth.model.AuthDtos.CompanyRegistrationRequest;
import com.study.fullstack.auth.model.AuthDtos.CompanySummaryDto;
import com.study.fullstack.auth.model.AuthDtos.CompanyUpgradeResponse;
import com.study.fullstack.auth.model.AuthDtos.LearnerPreferencesDto;
import com.study.fullstack.auth.model.AuthDtos.UpdatePreferencesRequest;
import com.study.fullstack.auth.model.AuthDtos.UpdateProfileRequest;
import com.study.fullstack.auth.service.AuthApplicationService;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

/**
 * REST endpoints quản lý hồ sơ cá nhân, mục tiêu ôn tập và đổi mật khẩu của người dùng đã xác thực.
 */
@RestController
@RequestMapping("/api/v1/users/me")
public class UserProfileRestController {

    private final AuthApplicationService authService;

    public UserProfileRestController(AuthApplicationService authService) {
        this.authService = authService;
    }

    @GetMapping("/profile")
    public ResponseEntity<AuthUserDto> getProfile(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(authService.getProfile(UUID.fromString(jwt.getSubject())));
    }

    @PatchMapping("/profile")
    public ResponseEntity<AuthUserDto> updateProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        AuthUserDto updated = authService.updateProfile(UUID.fromString(jwt.getSubject()), request);
        return ResponseEntity.ok(updated);
    }

    @PostMapping(value = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AuthUserDto> uploadAvatar(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam("file") MultipartFile file
    ) {
        AuthUserDto updated = authService.uploadAvatar(UUID.fromString(jwt.getSubject()), file);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/avatar")
    public ResponseEntity<AuthUserDto> deleteAvatar(@AuthenticationPrincipal Jwt jwt) {
        AuthUserDto updated = authService.deleteAvatar(UUID.fromString(jwt.getSubject()));
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        authService.changePassword(UUID.fromString(jwt.getSubject()), request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/preferences")
    public ResponseEntity<LearnerPreferencesDto> getPreferences(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(authService.getPreferences(UUID.fromString(jwt.getSubject())));
    }

    @PutMapping("/preferences")
    public ResponseEntity<LearnerPreferencesDto> savePreferences(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdatePreferencesRequest request
    ) {
        return ResponseEntity.ok(authService.savePreferences(UUID.fromString(jwt.getSubject()), request));
    }

    @GetMapping("/company")
    public ResponseEntity<CompanySummaryDto> getMyCompany(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(authService.getMyCompany(UUID.fromString(jwt.getSubject())));
    }

    @PostMapping("/company")
    public ResponseEntity<CompanyUpgradeResponse> registerOrUpdateMyCompany(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CompanyRegistrationRequest request
    ) {
        return ResponseEntity.ok(
                authService.registerOrUpdateMyCompany(UUID.fromString(jwt.getSubject()), request)
        );
    }
}
