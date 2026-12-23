package com.study.fullstack.auth.controller;

import com.study.fullstack.auth.config.AuthProperties;
import com.study.fullstack.auth.model.AuthDtos.*;
import com.study.fullstack.auth.service.AuthApplicationService;
import com.study.fullstack.auth.service.AuthRateLimiterService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthRestController {

    private final AuthApplicationService authService;
    private final AuthRateLimiterService rateLimiterService;
    private final AuthProperties properties;

    public AuthRestController(
            AuthApplicationService authService,
            AuthRateLimiterService rateLimiterService,
            AuthProperties properties
    ) {
        this.authService = authService;
        this.rateLimiterService = rateLimiterService;
        this.properties = properties;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthTokenResponse> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        rateLimiterService.checkRegisterLimit(resolveClientIp(servletRequest));
        IssuedSession session = authService.register(
                request,
                servletRequest.getHeader(HttpHeaders.USER_AGENT)
        );
        attachRefreshCookie(servletResponse, session.rawRefreshToken(), session.refreshMaxAgeSeconds());
        return ResponseEntity
                .created(URI.create("/api/v1/auth/me"))
                .body(session.tokenResponse());
    }

    @PostMapping("/login")
    public ResponseEntity<AuthTokenResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        rateLimiterService.checkLoginLimit(resolveClientIp(servletRequest), request.email());
        IssuedSession session = authService.login(
                request,
                servletRequest.getHeader(HttpHeaders.USER_AGENT)
        );
        attachRefreshCookie(servletResponse, session.rawRefreshToken(), session.refreshMaxAgeSeconds());
        return ResponseEntity.ok(session.tokenResponse());
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthTokenResponse> refresh(
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        String rawRefreshToken = extractRefreshCookie(servletRequest);
        IssuedSession session = authService.refresh(
                rawRefreshToken,
                servletRequest.getHeader(HttpHeaders.USER_AGENT)
        );
        attachRefreshCookie(servletResponse, session.rawRefreshToken(), session.refreshMaxAgeSeconds());
        return ResponseEntity.ok(session.tokenResponse());
    }

    @PostMapping("/oauth2/exchange")
    public ResponseEntity<AuthTokenResponse> exchangeOAuth2Code(
            @Valid @RequestBody OAuth2ExchangeRequest request
    ) {
        return ResponseEntity.ok(authService.exchangeOAuth2Code(request.code()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
        authService.logout(extractRefreshCookie(servletRequest));
        clearRefreshCookie(servletResponse);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/logout-all")
    public ResponseEntity<Void> logoutAll(
            @AuthenticationPrincipal Jwt jwt,
            HttpServletResponse servletResponse
    ) {
        authService.logoutAll(UUID.fromString(jwt.getSubject()));
        clearRefreshCookie(servletResponse);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<AuthUserDto> me(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(authService.getProfile(UUID.fromString(jwt.getSubject())));
    }

    @PostMapping("/password/set")
    public ResponseEntity<AuthUserDto> setPassword(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody SetPasswordRequest request
    ) {
        return ResponseEntity.ok(authService.setPassword(UUID.fromString(jwt.getSubject()), request));
    }

    @PatchMapping("/companies/{companyId}/verification")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CompanySummaryDto> verifyCompany(
            @PathVariable UUID companyId,
            @Valid @RequestBody VerifyCompanyRequest request
    ) {
        return ResponseEntity.ok(authService.verifyCompany(companyId, request));
    }

    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",", 2)[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }

    private void attachRefreshCookie(HttpServletResponse response, String token, long maxAgeSeconds) {
        ResponseCookie cookie = ResponseCookie.from(properties.getCookieName(), token)
                .httpOnly(true)
                .secure(properties.isCookieSecure())
                .sameSite("Lax")
                .path("/api/v1/auth")
                .maxAge(maxAgeSeconds)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void clearRefreshCookie(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from(properties.getCookieName(), "")
                .httpOnly(true)
                .secure(properties.isCookieSecure())
                .sameSite("Lax")
                .path("/api/v1/auth")
                .maxAge(0)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String extractRefreshCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (properties.getCookieName().equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }
}
