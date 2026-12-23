package com.study.fullstack.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.auth.entity.CompanyEntity;
import com.study.fullstack.auth.entity.UserEntity;
import com.study.fullstack.auth.repository.CompanyJpaRepository;
import com.study.fullstack.auth.repository.UserJpaRepository;
import com.study.fullstack.auth.service.AuthApplicationService;
import com.study.fullstack.auth.service.AuthRateLimiterService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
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
        "spring.cloud.config.enabled=false",
        "app.auth.rate-limit-redis-enabled=false"
})
@AutoConfigureMockMvc
class AuthFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthApplicationService authService;

    @Autowired
    private AuthRateLimiterService rateLimiterService;

    @Autowired
    private UserJpaRepository userRepository;

    @Autowired
    private CompanyJpaRepository companyRepository;

    @BeforeEach
    void resetRateLimiter() {
        rateLimiterService.resetLocalBuckets();
    }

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

        // 5th failed attempt -> 423 Locked with Retry-After header
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badLoginPayload))
                .andExpect(status().isLocked())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER))
                .andExpect(jsonPath("$.errorCode").value("account-locked"))
                .andExpect(jsonPath("$.lockedUntil").exists());
    }

    @Test
    void bruteForceLockResetsAfterLockoutExpires() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Expiry Target",
                                "email", "lock.expiry@example.com",
                                "password", "ValidPass999",
                                "role", "ROLE_LEARNER"
                        ))))
                .andExpect(status().isCreated());

        String badLoginPayload = objectMapper.writeValueAsString(Map.of(
                "email", "lock.expiry@example.com",
                "password", "WrongPass000",
                "rememberMe", false
        ));

        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(badLoginPayload))
                    .andExpect(status().isUnauthorized());
        }

        // 4th failure reports remainingAttempts = 1
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badLoginPayload))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.remainingAttempts").value(1));

        // 5th failure locks account
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badLoginPayload))
                .andExpect(status().isLocked())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER));

        // Simulate expired lockout window
        UserEntity user = userRepository.findByEmailIgnoreCase("lock.expiry@example.com").orElseThrow();
        user.setLockedUntil(Instant.now().minusSeconds(5));
        userRepository.saveAndFlush(user);

        // Next wrong password resets prior counter -> returns 401 (remainingAttempts=4), NOT 423
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badLoginPayload))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.remainingAttempts").value(4));

        // Valid password succeeds and clears counter
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "lock.expiry@example.com",
                                "password", "ValidPass999",
                                "rememberMe", false
                        ))))
                .andExpect(status().isOk());

        UserEntity unlocked = userRepository.findByEmailIgnoreCase("lock.expiry@example.com").orElseThrow();
        assertThat(unlocked.getFailedLoginAttempts()).isZero();
        assertThat(unlocked.getLockedUntil()).isNull();
    }

    @Test
    void pureOAuth2UserCanSetLocalPasswordOnceAndLoginWithEmail() throws Exception {
        var callbackSession = authService.handleOAuth2Callback(
                "GOOGLE",
                "google-uid-setpw-1",
                "oauth.only@example.com",
                true,
                "OAuth Only User",
                null,
                "JUnit"
        );
        var exchanged = authService.exchangeOAuth2Code(callbackSession.oneTimeExchangeCode());
        String accessToken = exchanged.accessToken();
        assertThat(exchanged.user().providers()).containsExactly("GOOGLE");

        // First set-password succeeds and enables LOCAL provider
        mockMvc.perform(post("/api/v1/auth/password/set")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "newPassword", "LocalPass@2026"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.providers", hasItem("GOOGLE")))
                .andExpect(jsonPath("$.providers", hasItem("LOCAL")));

        // Second set-password rejected with 409 Conflict
        mockMvc.perform(post("/api/v1/auth/password/set")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "newPassword", "AnotherPass@2026"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("password-already-set"));

        // Can now log in via email + local password
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "oauth.only@example.com",
                                "password", "LocalPass@2026",
                                "rememberMe", false
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.providers", hasItem("LOCAL")));
    }

    @Test
    void recruiterRegistrationAndLearnerCompanyUpgradeVerificationFlow() throws Exception {
        // 1. Register as ROLE_RECRUITER creates PENDING company
        MvcResult recruiterReg = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "HR Startup",
                                "email", "talent@novastart.io",
                                "password", "Recruit@2026",
                                "role", "ROLE_RECRUITER",
                                "companyName", "NovaStart Labs",
                                "companyDomain", "novastart.io"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.companyName").value("NovaStart Labs"))
                .andExpect(jsonPath("$.user.companyDomain").value("novastart.io"))
                .andExpect(jsonPath("$.user.companyVerificationStatus").value("PENDING"))
                .andExpect(jsonPath("$.user.companyId").isNotEmpty())
                .andReturn();

        String recruiterCompanyId = objectMapper.readTree(recruiterReg.getResponse().getContentAsString())
                .get("user").get("companyId").asText();
        CompanyEntity persisted = companyRepository.findById(UUID.fromString(recruiterCompanyId)).orElseThrow();
        assertThat(persisted.getVerificationStatus()).isEqualTo("PENDING");
        assertThat(persisted.getVerifiedAt()).isNull();

        // 2. Register as ROLE_LEARNER, then upgrade via POST /api/v1/users/me/company
        MvcResult learnerReg = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Upgrading Learner",
                                "email", "founder@techseed.vn",
                                "password", "Upgrade@2026",
                                "role", "ROLE_LEARNER"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String learnerToken = objectMapper.readTree(learnerReg.getResponse().getContentAsString())
                .get("accessToken").asText();

        MvcResult upgradeResult = mockMvc.perform(post("/api/v1/users/me/company")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "TechSeed Vietnam",
                                "domain", "techseed.vn"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.company.verificationStatus").value("PENDING"))
                .andExpect(jsonPath("$.session.user.roles[0]").value("ROLE_RECRUITER"))
                .andExpect(jsonPath("$.session.user.companyVerificationStatus").value("PENDING"))
                .andReturn();

        JsonNode upgradeJson = objectMapper.readTree(upgradeResult.getResponse().getContentAsString());
        String upgradedCompanyId = upgradeJson.get("company").get("id").asText();
        String upgradedToken = upgradeJson.get("session").get("accessToken").asText();

        // Fresh JWT carries companyId claim
        JsonNode upgradedClaims = decodePayload(upgradedToken);
        assertThat(upgradedClaims.get("companyId").asText()).isEqualTo(upgradedCompanyId);
        assertThat(upgradedClaims.get("companyStatus").asText()).isEqualTo("PENDING");

        // GET /api/v1/users/me/company returns PENDING
        mockMvc.perform(get("/api/v1/users/me/company")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + upgradedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.domain").value("techseed.vn"))
                .andExpect(jsonPath("$.verificationStatus").value("PENDING"));

        // Non-admin cannot verify company -> 403 Forbidden RFC 7807
        mockMvc.perform(patch("/api/v1/auth/companies/" + upgradedCompanyId + "/verification")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + upgradedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "VERIFIED"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("forbidden"));

        // Admin verifies company -> 200 OK VERIFIED
        MvcResult adminLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "admin@fullstack.local",
                                "password", "Admin@2026",
                                "rememberMe", false
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String adminToken = objectMapper.readTree(adminLogin.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(patch("/api/v1/auth/companies/" + upgradedCompanyId + "/verification")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "VERIFIED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.verifiedAt").isNotEmpty());

        // Verified company cannot be overwritten via self-service endpoint -> 409 Conflict
        mockMvc.perform(post("/api/v1/users/me/company")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + upgradedToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "TechSeed Hijacked",
                                "domain", "otherdomain.vn"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("company-already-verified"));
    }

    @Test
    void loginRateLimitReturns429WithRetryAfterHeader() throws Exception {
        String ip = "203.0.113.42";
        String payload = objectMapper.writeValueAsString(Map.of(
                "email", "ratelimit.probe@example.com",
                "password", "WrongPass123",
                "rememberMe", false
        ));

        for (int i = 0; i < 10; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .header("X-Forwarded-For", ip)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(payload))
                    .andExpect(status().isUnauthorized());
        }

        // 11th request within 60s window -> 429 Too Many Requests + Retry-After
        mockMvc.perform(post("/api/v1/auth/login")
                        .header("X-Forwarded-For", ip)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER))
                .andExpect(jsonPath("$.errorCode").value("rate-limit-exceeded"));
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
        return decodePayload(jwt).get("jti").asText();
    }

    private JsonNode decodePayload(String jwt) throws Exception {
        String payloadBase64 = jwt.split("\\.")[1];
        byte[] decoded = Base64.getUrlDecoder().decode(payloadBase64);
        return objectMapper.readTree(new String(decoded, StandardCharsets.UTF_8));
    }
}
