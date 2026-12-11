package com.study.fullstack.auth.controller;

import com.study.fullstack.auth.config.AuthProperties;
import com.study.fullstack.auth.model.AuthDtos.*;
import com.study.fullstack.auth.service.AuthApplicationService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthRestController {

    private final AuthApplicationService authService;
    private final AuthProperties properties;

    public AuthRestController(AuthApplicationService authService, AuthProperties properties) {
        this.authService = authService;
        this.properties = properties;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthTokenResponse> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse
    ) {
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
    public ResponseEntity<Void> setPassword(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody SetPasswordRequest request
    ) {
        authService.setPassword(UUID.fromString(jwt.getSubject()), request);
        return ResponseEntity.noContent().build();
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
