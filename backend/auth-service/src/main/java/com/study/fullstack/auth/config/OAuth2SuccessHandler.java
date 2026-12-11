package com.study.fullstack.auth.config;

import com.study.fullstack.auth.service.AuthApplicationService;
import com.study.fullstack.auth.service.AuthApplicationService.OAuth2CallbackSession;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.util.Map;

@Component
public class OAuth2SuccessHandler implements AuthenticationSuccessHandler {

    private final AuthApplicationService authService;
    private final AuthProperties properties;

    public OAuth2SuccessHandler(AuthApplicationService authService, AuthProperties properties) {
        this.authService = authService;
        this.properties = properties;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException {
        OAuth2AuthenticationToken oauthToken = (OAuth2AuthenticationToken) authentication;
        String provider = oauthToken.getAuthorizedClientRegistrationId();
        OAuth2User oauthUser = oauthToken.getPrincipal();
        Map<String, Object> attrs = oauthUser.getAttributes();

        String providerUserId = resolveProviderUserId(provider, attrs);
        String email = stringAttr(attrs.get("email"));
        boolean emailVerified = resolveEmailVerified(provider, attrs, email);
        String fullName = resolveFullName(attrs);
        String avatarUrl = resolveAvatar(attrs);

        OAuth2CallbackSession callbackSession = authService.handleOAuth2Callback(
                provider,
                providerUserId,
                email,
                emailVerified,
                fullName,
                avatarUrl,
                request.getHeader(HttpHeaders.USER_AGENT)
        );

        ResponseCookie cookie = ResponseCookie.from(properties.getCookieName(), callbackSession.rawRefreshToken())
                .httpOnly(true)
                .secure(properties.isCookieSecure())
                .sameSite("Lax")
                .path("/api/v1/auth")
                .maxAge(callbackSession.refreshMaxAgeSeconds())
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());

        String redirectUrl = UriComponentsBuilder.fromUriString(properties.getFrontendCallbackUrl())
                .queryParam("code", callbackSession.oneTimeExchangeCode())
                .build()
                .toUriString();
        response.sendRedirect(redirectUrl);
    }

    private String resolveProviderUserId(String provider, Map<String, Object> attrs) {
        if ("google".equalsIgnoreCase(provider) && attrs.get("sub") != null) {
            return String.valueOf(attrs.get("sub"));
        }
        if (attrs.get("id") != null) {
            return String.valueOf(attrs.get("id"));
        }
        return String.valueOf(attrs.getOrDefault("sub", "unknown"));
    }

    private boolean resolveEmailVerified(String provider, Map<String, Object> attrs, String email) {
        if (email == null || email.isBlank()) {
            return false;
        }
        if ("google".equalsIgnoreCase(provider)) {
            return Boolean.TRUE.equals(attrs.get("email_verified"));
        }
        // GitHub primary verified email returned from /user endpoint or public email
        return true;
    }

    private String resolveFullName(Map<String, Object> attrs) {
        String name = stringAttr(attrs.get("name"));
        if (name != null && !name.isBlank()) {
            return name;
        }
        String login = stringAttr(attrs.get("login"));
        return login != null && !login.isBlank() ? login : "Developer";
    }

    private String resolveAvatar(Map<String, Object> attrs) {
        String picture = stringAttr(attrs.get("picture"));
        if (picture != null) {
            return picture;
        }
        return stringAttr(attrs.get("avatar_url"));
    }

    private String stringAttr(Object value) {
        return value != null ? String.valueOf(value) : null;
    }
}
