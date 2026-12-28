package com.study.fullstack.gateway;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.study.fullstack.gateway.config.GatewayRateLimitProperties;
import com.study.fullstack.gateway.observability.CorrelationIdGlobalFilter;
import com.study.fullstack.gateway.security.GatewayRateLimiterGlobalFilter;
import com.study.fullstack.gateway.security.JwtGatewayGlobalFilter;
import com.sun.net.httpserver.HttpServer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class GatewaySecurityAndRateLimiterTest {

    private HttpServer jwksServer;
    private String jwksUri;
    private RSAKey rsaJwk;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() throws Exception {
        KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
        kpg.initialize(2048);
        KeyPair keyPair = kpg.generateKeyPair();
        rsaJwk = new RSAKey.Builder((RSAPublicKey) keyPair.getPublic())
                .privateKey((RSAPrivateKey) keyPair.getPrivate())
                .keyID("gw-test-kid")
                .build();
        String jwksJson = new JWKSet(rsaJwk.toPublicJWK()).toString();

        jwksServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        jwksServer.createContext("/.well-known/jwks.json", exchange -> {
            byte[] bytes = jwksJson.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        jwksServer.start();
        jwksUri = "http://127.0.0.1:" + jwksServer.getAddress().getPort() + "/.well-known/jwks.json";
    }

    @AfterEach
    void tearDown() {
        if (jwksServer != null) {
            jwksServer.stop(0);
        }
    }

    @Test
    void jwtFilterStripsSpoofedHeadersEnforcesRbacAndInjectsVerifiedClaims() throws Exception {
        JwtGatewayGlobalFilter filter = new JwtGatewayGlobalFilter(jwksUri, WebClient.builder(), objectMapper);

        // 1. Missing token on protected admin route -> 401
        MockServerWebExchange unauthExchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/admin/users")
                        .header("X-User-Id", "spoofed-id")
                        .header("X-User-Roles", "ROLE_ADMIN")
                        .build()
        );
        GatewayFilterChain neverCalled = ex -> Mono.error(new AssertionError("Chain should not be invoked"));
        filter.filter(unauthExchange, neverCalled).block();
        assertThat(unauthExchange.getResponse().getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        // 2. Learner token calling /api/v1/admin/** and /api/v1/recruiter/** -> 403
        String learnerToken = signJwt("user-learner-1", "learner@test.local", List.of("ROLE_LEARNER"), null);
        MockServerWebExchange adminForbidden = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + learnerToken)
                        .build()
        );
        filter.filter(adminForbidden, neverCalled).block();
        assertThat(adminForbidden.getResponse().getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        MockServerWebExchange recruiterForbidden = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/recruiter/banks")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + learnerToken)
                        .build()
        );
        filter.filter(recruiterForbidden, neverCalled).block();
        assertThat(recruiterForbidden.getResponse().getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        // 3. Admin token calling /api/v1/admin/** -> strips spoofed headers, injects verified claims
        String adminToken = signJwt("user-admin-1", "admin@test.local", List.of("ROLE_ADMIN"), "comp-123");
        MockServerWebExchange adminAllowed = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .header("X-User-Id", "evil-spoof")
                        .header("X-Company-Id", "evil-company")
                        .build()
        );
        AtomicReference<HttpHeaders> captured = new AtomicReference<>();
        filter.filter(adminAllowed, ex -> {
            captured.set(ex.getRequest().getHeaders());
            return Mono.empty();
        }).block();

        assertThat(captured.get()).isNotNull();
        assertThat(captured.get().getFirst("X-User-Id")).isEqualTo("user-admin-1");
        assertThat(captured.get().getFirst("X-User-Email")).isEqualTo("admin@test.local");
        assertThat(captured.get().getFirst("X-User-Roles")).isEqualTo("ROLE_ADMIN");
        assertThat(captured.get().getFirst("X-Company-Id")).isEqualTo("comp-123");
    }

    @Test
    void rateLimiterClassifiesTiersEnforcesQuotaAndTracksMetrics() {
        GatewayRateLimitProperties props = new GatewayRateLimitProperties();
        props.setEnabled(true);
        props.setRedisEnabled(false);
        props.setAuthMaxRequests(2);
        props.setAuthWindowSeconds(60);
        props.setJudge0MaxRequests(2);
        props.setLlmMaxRequests(1);
        SimpleMeterRegistry meterRegistry = new SimpleMeterRegistry();

        GatewayRateLimiterGlobalFilter filter = new GatewayRateLimiterGlobalFilter(props, null, objectMapper, meterRegistry);
        assertThat(filter.resolveTier("/api/v1/auth/login")).isEqualTo(GatewayRateLimiterGlobalFilter.RateTier.AUTH);
        assertThat(filter.resolveTier("/api/v1/sandboxes/sbx-1/judge0/run")).isEqualTo(GatewayRateLimiterGlobalFilter.RateTier.JUDGE0);
        assertThat(filter.resolveTier("/api/v1/interviews/sessions/1/message")).isEqualTo(GatewayRateLimiterGlobalFilter.RateTier.LLM);
        assertThat(filter.resolveTier("/api/v1/courses")).isEqualTo(GatewayRateLimiterGlobalFilter.RateTier.GENERAL);

        // Two requests allowed for user A on Judge0, third blocked with 429 + Retry-After
        for (int i = 0; i < 2; i++) {
            MockServerWebExchange ex = MockServerWebExchange.from(
                    MockServerHttpRequest.post("/api/v1/sandboxes/sbx-1/judge0/run")
                            .header("X-User-Id", "user-a")
                            .build()
            );
            filter.filter(ex, e -> Mono.empty()).block();
            assertThat(ex.getResponse().getStatusCode()).isNull();
            assertThat(ex.getResponse().getHeaders().getFirst("X-RateLimit-Tier")).isEqualTo("JUDGE0");
            assertThat(ex.getResponse().getHeaders().getFirst("X-RateLimit-Engine")).isEqualTo("IN_MEMORY_FALLBACK");
        }

        MockServerWebExchange blocked = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/sandboxes/sbx-1/judge0/run")
                        .header("X-User-Id", "user-a")
                        .build()
        );
        filter.filter(blocked, e -> Mono.empty()).block();
        assertThat(blocked.getResponse().getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(blocked.getResponse().getHeaders().getFirst(HttpHeaders.RETRY_AFTER)).isNotBlank();

        // Separate user B keeps an independent quota
        MockServerWebExchange userB = MockServerWebExchange.from(
                MockServerHttpRequest.post("/api/v1/sandboxes/sbx-1/judge0/run")
                        .header("X-User-Id", "user-b")
                        .build()
        );
        filter.filter(userB, e -> Mono.empty()).block();
        assertThat(userB.getResponse().getStatusCode()).isNull();

        assertThat(meterRegistry.get("gateway.rate.limit.requests")
                .tag("tier", "JUDGE0")
                .tag("outcome", "blocked")
                .counter().count()).isEqualTo(1.0);
    }

    @Test
    void correlationFilterGeneratesAndPreservesRequestId() {
        SimpleMeterRegistry meterRegistry = new SimpleMeterRegistry();
        CorrelationIdGlobalFilter filter = new CorrelationIdGlobalFilter(meterRegistry);

        MockServerWebExchange generated = MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/courses").build());
        AtomicReference<String> downstreamId = new AtomicReference<>();
        filter.filter(generated, ex -> {
            downstreamId.set(ex.getRequest().getHeaders().getFirst(CorrelationIdGlobalFilter.HEADER_REQUEST_ID));
            return Mono.empty();
        }).block();

        assertThat(downstreamId.get()).isNotBlank();
        assertThat(generated.getResponse().getHeaders().getFirst(CorrelationIdGlobalFilter.HEADER_REQUEST_ID))
                .isEqualTo(downstreamId.get());

        MockServerWebExchange preserved = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/courses")
                        .header(CorrelationIdGlobalFilter.HEADER_REQUEST_ID, "trace-req-123456")
                        .build()
        );
        filter.filter(preserved, ex -> Mono.empty()).block();
        assertThat(preserved.getResponse().getHeaders().getFirst(CorrelationIdGlobalFilter.HEADER_REQUEST_ID))
                .isEqualTo("trace-req-123456");

        assertThat(meterRegistry.get("gateway.http.requests").timer().count()).isEqualTo(2L);
    }

    private String signJwt(String subject, String email, List<String> roles, String companyId) throws Exception {
        JWTClaimsSet.Builder builder = new JWTClaimsSet.Builder()
                .subject(subject)
                .claim("email", email)
                .claim("roles", roles)
                .issueTime(new Date())
                .expirationTime(Date.from(Instant.now().plusSeconds(300)));
        if (companyId != null) {
            builder.claim("companyId", companyId);
            builder.claim("companyStatus", "VERIFIED");
        }
        SignedJWT jwt = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(rsaJwk.getKeyID()).build(),
                builder.build()
        );
        jwt.sign(new RSASSASigner(rsaJwk.toPrivateKey()));
        return jwt.serialize();
    }
}
