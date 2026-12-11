package com.study.fullstack.auth.controller;

import com.study.fullstack.auth.model.AuthDtos.AuthUserDto;
import com.study.fullstack.auth.model.AuthDtos.ChangePasswordRequest;
import com.study.fullstack.auth.model.AuthDtos.UpdateProfileRequest;
import com.study.fullstack.auth.service.AuthApplicationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * REST endpoints quản lý hồ sơ cá nhân và đổi mật khẩu của người dùng đã xác thực.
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

    @PostMapping("/password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        authService.changePassword(UUID.fromString(jwt.getSubject()), request);
        return ResponseEntity.noContent().build();
    }
}
