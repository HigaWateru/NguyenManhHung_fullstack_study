package com.study.fullstack.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.config.enabled=false"
})
@AutoConfigureMockMvc
class AuthFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void fullJwtRegisterRefreshRotationReuseDetectionAndLogoutFlow() throws Exception {
        // 1. Register -> 201 Created + Location + RS256 Bearer JWT + HttpOnly Cookie
        MvcResult registerResult = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Nguyen Van A",
                                "email", "learner.jwt@example.com",
                                "password", "StrongPass123",
                                "role", "ROLE_LEARNER"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.LOCATION, "/api/v1/auth/me"))
                .andExpect(cookie().exists("fs_refresh_token"))
                .andExpect(cookie().httpOnly("fs_refresh_token", true))
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("learner.jwt@example.com"))
                .andReturn();

        JsonNode registerBody = objectMapper.readTree(registerResult.getResponse().getContentAsString());
        String token1 = registerBody.get("accessToken").asText();
        String jti1 = extractJti(token1);
        Cookie cookie1 = registerResult.getResponse().getCookie("fs_refresh_token");
        assertThat(cookie1).isNotNull();

        // 2. Duplicate registration -> 409 Conflict RFC 7807
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Duplicate",
                                "email", "learner.jwt@example.com",
                                "password", "StrongPass123",
                                "role", "ROLE_LEARNER"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));

        // 3. Protected GET /me -> 401 without Bearer, 200 with Bearer
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("learner.jwt@example.com"));

        // 4. Refresh Token Rotation -> new jti and new cookie2
        MvcResult refreshResult = mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(cookie1))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("fs_refresh_token"))
                .andReturn();

        JsonNode refreshBody = objectMapper.readTree(refreshResult.getResponse().getContentAsString());
        String token2 = refreshBody.get("accessToken").asText();
        String jti2 = extractJti(token2);
        Cookie cookie2 = refreshResult.getResponse().getCookie("fs_refresh_token");
        assertThat(jti2).isNotEqualTo(jti1);
        assertThat(cookie2).isNotNull();
        assertThat(cookie2.getValue()).isNotEqualTo(cookie1.getValue());

        // 5. Reuse Detection: replaying old cookie1 revokes whole family (including cookie2)
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie1))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("refresh-token-reuse-detected"));

        mockMvc.perform(post("/api/v1/auth/refresh").cookie(cookie2))
                .andExpect(status().isUnauthorized());

        // 6. Login & Logout -> 204 No Content and clears cookie
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "learner.jwt@example.com",
                                "password", "StrongPass123",
                                "rememberMe", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("fs_refresh_token"))
                .andReturn();
        Cookie cookie3 = loginResult.getResponse().getCookie("fs_refresh_token");
        assertThat(cookie3).isNotNull();

        mockMvc.perform(post("/api/v1/auth/logout").cookie(cookie3))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("fs_refresh_token", 0));

        // 7. JWKS public key endpoint exposes RSA key
        mockMvc.perform(get("/.well-known/jwks.json"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.keys[0].kty").value("RSA"))
                .andExpect(jsonPath("$.keys[0].d").doesNotExist());
    }

    @Test
    void bruteForceLockAfterFiveFailedLogins() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Lock Target",
                                "email", "lock.target@example.com",
                                "password", "ValidPass999",
                                "role", "ROLE_LEARNER"
                        ))))
                .andExpect(status().isCreated());

        String badLoginPayload = objectMapper.writeValueAsString(Map.of(
                "email", "lock.target@example.com",
                "password", "WrongPass000",
                "rememberMe", false
        ));

        for (int i = 0; i < 4; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(badLoginPayload))
                    .andExpect(status().isUnauthorized());
        }

        // 5th failed attempt -> 423 Locked
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badLoginPayload))
                .andExpect(status().isLocked())
                .andExpect(jsonPath("$.errorCode").value("account-locked"));
    }

    @Test
    void seededDemoLoginProfileUpdateAndChangePasswordFlow() throws Exception {
        // 1. Seeded QA learner account from AuthDemoDataInitializer logs in out-of-the-box
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "learner@fullstack.local",
                                "password", "Study@2026",
                                "rememberMe", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.fullName").value("Nguyễn Minh Anh"))
                .andExpect(jsonPath("$.user.roles[0]").value("ROLE_LEARNER"))
                .andReturn();

        String accessToken = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("accessToken").asText();

        // 2. PATCH /api/v1/users/me/profile updates fields & persists on GET
        mockMvc.perform(patch("/api/v1/users/me/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Nguyễn Minh Anh Updated",
                                "headline", "Senior Fullstack Engineer",
                                "bio", "Tối ưu hệ thống Java 21 và React.",
                                "githubUrl", "https://github.com/minhanh-updated",
                                "linkedinUrl", "https://linkedin.com/in/minhanh-updated",
                                "avatarUrl", "https://example.com/avatar.png"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Nguyễn Minh Anh Updated"))
                .andExpect(jsonPath("$.headline").value("Senior Fullstack Engineer"))
                .andExpect(jsonPath("$.linkedinUrl").value("https://linkedin.com/in/minhanh-updated"));

        mockMvc.perform(get("/api/v1/users/me/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Nguyễn Minh Anh Updated"))
                .andExpect(jsonPath("$.avatarUrl").value("https://example.com/avatar.png"));

        // 2B. Rejects Base64 avatar URLs (migrated to Cloudinary CDN) and supports DELETE /avatar
        mockMvc.perform(patch("/api/v1/users/me/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Nguyễn Minh Anh Updated",
                                "avatarUrl", "data:image/png;base64,iVBORw0KGgo="
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("base64-avatar-not-allowed"));

        mockMvc.perform(delete("/api/v1/users/me/avatar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").doesNotExist());

        // 3. POST /api/v1/users/me/password rejects wrong current password, accepts valid change
        mockMvc.perform(post("/api/v1/users/me/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "WrongPass123",
                                "newPassword", "NewStudy@2026"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("invalid-current-password"));

        mockMvc.perform(post("/api/v1/users/me/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "Study@2026",
                                "newPassword", "NewStudy@2026"
                        ))))
                .andExpect(status().isNoContent());

        // Old password fails, new password succeeds
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "learner@fullstack.local",
                                "password", "Study@2026",
                                "rememberMe", false
                        ))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "learner@fullstack.local",
                                "password", "NewStudy@2026",
                                "rememberMe", false
                        ))))
                .andExpect(status().isOk());

        // 4. GET & PUT /api/v1/users/me/preferences persists targetLevel, targetRole & preferredLanguages
        mockMvc.perform(get("/api/v1/users/me/preferences")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.onboardingCompleted").value(true))
                .andExpect(jsonPath("$.targetLevel").value("Middle"));

        mockMvc.perform(put("/api/v1/users/me/preferences")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetRole", "Backend Engineer",
                                "preferredLanguages", java.util.List.of("Java 21", "PostgreSQL SQL"),
                                "targetLevel", "Senior",
                                "onboardingCompleted", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetLevel").value("Senior"))
                .andExpect(jsonPath("$.targetRole").value("Backend Engineer"))
                .andExpect(jsonPath("$.preferredLanguages[1]").value("PostgreSQL SQL"));
    }

    @Test
    void oauth2AuthorizationEndpointsRedirectToGoogleAndGithub() throws Exception {
        mockMvc.perform(get("/oauth2/authorization/google"))
                .andExpect(status().isFound())
                .andExpect(header().string(HttpHeaders.LOCATION, startsWith("https://accounts.google.com/o/oauth2/v2/auth")))
                .andExpect(header().string(HttpHeaders.LOCATION, containsString("redirect_uri=")));

        mockMvc.perform(get("/oauth2/authorization/github"))
                .andExpect(status().isFound())
                .andExpect(header().string(HttpHeaders.LOCATION, startsWith("https://github.com/login/oauth/authorize")))
                .andExpect(header().string(HttpHeaders.LOCATION, containsString("redirect_uri=")));
    }

    private String extractJti(String jwt) throws Exception {
        String payloadBase64 = jwt.split("\\.")[1];
        byte[] decoded = Base64.getUrlDecoder().decode(payloadBase64);
        JsonNode node = objectMapper.readTree(new String(decoded, StandardCharsets.UTF_8));
        return node.get("jti").asText();
    }
}
