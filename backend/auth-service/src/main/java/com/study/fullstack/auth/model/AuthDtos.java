package com.study.fullstack.auth.model;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank(message = "Họ và tên không được để trống.")
            @Size(min = 2, max = 120, message = "Họ và tên phải từ 2 đến 120 ký tự.")
            String fullName,

            @NotBlank(message = "Email không được để trống.")
            @Email(message = "Định dạng email không hợp lệ.")
            String email,

            @NotBlank(message = "Mật khẩu không được để trống.")
            @Size(min = 8, max = 128, message = "Mật khẩu cần tối thiểu 8 ký tự.")
            String password,

            String role,
            String companyName
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email không được để trống.")
            @Email(message = "Định dạng email không hợp lệ.")
            String email,

            @NotBlank(message = "Mật khẩu không được để trống.")
            String password,

            boolean rememberMe
    ) {
    }

    public record OAuth2ExchangeRequest(
            @NotBlank(message = "Mã đổi token OAuth2 không được để trống.")
            String code
    ) {
    }

    public record SetPasswordRequest(
            @NotBlank(message = "Mật khẩu mới không được để trống.")
            @Size(min = 8, max = 128, message = "Mật khẩu cần tối thiểu 8 ký tự.")
            String newPassword
    ) {
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "Họ và tên không được để trống.")
            @Size(min = 2, max = 120, message = "Họ và tên phải từ 2 đến 120 ký tự.")
            String fullName,

            String avatarUrl,

            @Size(max = 200, message = "Chức danh không được vượt quá 200 ký tự.")
            String headline,

            @Size(max = 1000, message = "Giới thiệu ngắn không được vượt quá 1000 ký tự.")
            String bio,

            @Size(max = 200, message = "Tên công ty không được vượt quá 200 ký tự.")
            String companyName,

            @Size(max = 300, message = "Liên kết GitHub không được vượt quá 300 ký tự.")
            String githubUrl,

            @Size(max = 300, message = "Liên kết LinkedIn không được vượt quá 300 ký tự.")
            String linkedinUrl
    ) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Vui lòng nhập mật khẩu hiện tại.")
            String currentPassword,

            @NotBlank(message = "Mật khẩu mới không được để trống.")
            @Size(min = 8, max = 128, message = "Mật khẩu mới cần tối thiểu 8 ký tự.")
            String newPassword
    ) {
    }

    public record LearnerPreferencesDto(
            String targetRole,
            List<String> preferredLanguages,
            String targetLevel,
            boolean onboardingCompleted
    ) {
    }

    public record UpdatePreferencesRequest(
            @NotBlank(message = "Vui lòng chọn vị trí mục tiêu.")
            @Size(max = 80, message = "Tên vị trí không được vượt quá 80 ký tự.")
            String targetRole,

            @NotEmpty(message = "Vui lòng chọn ít nhất 1 ngôn ngữ hoặc công nghệ ưu tiên.")
            List<String> preferredLanguages,

            @NotBlank(message = "Vui lòng chọn cấp độ mục tiêu.")
            @Size(max = 40, message = "Cấp độ không được vượt quá 40 ký tự.")
            String targetLevel,

            Boolean onboardingCompleted
    ) {
    }

    public record AuthUserDto(
            String id,
            String email,
            String fullName,
            String avatarUrl,
            String headline,
            String bio,
            String githubUrl,
            String linkedinUrl,
            List<String> roles,
            List<String> providers,
            String companyName
    ) {
    }

    public record AuthTokenResponse(
            String accessToken,
            String tokenType,
            long expiresInSeconds,
            AuthUserDto user
    ) {
    }

    public record IssuedSession(
            AuthTokenResponse tokenResponse,
            String rawRefreshToken,
            long refreshMaxAgeSeconds
    ) {
    }
}
