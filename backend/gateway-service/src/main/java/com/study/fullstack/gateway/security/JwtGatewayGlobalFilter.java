package com.study.fullstack.gateway.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.JWSVerifier;
import com.nimbusds.jose.crypto.RSASSAVerifier;
import com.nimbusds.jose.jwk.JWK;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.Collectors;

@Component
public class JwtGatewayGlobalFilter implements GlobalFilter, Ordered {

    private static final String HEADER_USER_ID = "X-User-Id";
    private static final String HEADER_USER_EMAIL = "X-User-Email";
    private static final String HEADER_USER_ROLES = "X-User-Roles";
    private static final String HEADER_COMPANY_ID = "X-Company-Id";
    private static final String HEADER_COMPANY_STATUS = "X-Company-Status";
    private static final Duration JWKS_CACHE_TTL = Duration.ofMinutes(5);

    private final String jwksUri;
    private final WebClient webClient;
    private final ObjectMapper objectMapper;
    private final AtomicReference<CachedJwks> jwksCache = new AtomicReference<>();

    public JwtGatewayGlobalFilter(
            @Value("${app.security.jwks-uri:http://localhost:8086/.well-known/jwks.json}") String jwksUri,
            WebClient.Builder webClientBuilder,
            ObjectMapper objectMapper
    ) {
        this.jwksUri = jwksUri;
        this.webClient = webClientBuilder.build();
        this.objectMapper = objectMapper;
    }

    @Override
    public int getOrder() {
        return -100;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest sanitizedRequest = exchange.getRequest().mutate()
                .headers(headers -> {
                    headers.remove(HEADER_USER_ID);
                    headers.remove(HEADER_USER_EMAIL);
                    headers.remove(HEADER_USER_ROLES);
                    headers.remove(HEADER_COMPANY_ID);
                    headers.remove(HEADER_COMPANY_STATUS);
                })
                .build();

        ServerWebExchange sanitizedExchange = exchange.mutate().request(sanitizedRequest).build();
        HttpMethod method = sanitizedRequest.getMethod();
        String path = sanitizedRequest.getURI().getPath();

        if (HttpMethod.OPTIONS.equals(method) || isAuthEndpoint(path)) {
            return chain.filter(sanitizedExchange);
        }

        boolean requiresAuth = isProtectedRoute(method, path);
        String authHeader = sanitizedRequest.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            if (requiresAuth) {
                return unauthorized(sanitizedExchange, "Thiếu Bearer JWT hợp lệ trong header Authorization.");
            }
            return chain.filter(sanitizedExchange);
        }

        String rawToken = authHeader.substring(7).trim();
        return verifyJwt(rawToken)
                .flatMap(claims -> {
                    String rolesHeader = rolesClaim(claims);
                    if (path.startsWith("/api/v1/admin/") && !hasRole(rolesHeader, "ROLE_ADMIN")) {
                        return forbidden(sanitizedExchange, "Tuyến quản trị chỉ dành cho tài khoản quản trị viên.");
                    }
                    if (path.startsWith("/api/v1/recruiter/")
                            && !hasRole(rolesHeader, "ROLE_RECRUITER")
                            && !hasRole(rolesHeader, "ROLE_ADMIN")) {
                        return forbidden(sanitizedExchange, "Tuyến tuyển dụng chỉ dành cho nhà tuyển dụng hoặc quản trị viên.");
                    }
                    ServerHttpRequest.Builder reqBuilder = sanitizedRequest.mutate()
                            .header(HEADER_USER_ID, claims.getSubject() != null ? claims.getSubject() : "")
                            .header(HEADER_USER_EMAIL, stringClaim(claims, "email"))
                            .header(HEADER_USER_ROLES, rolesHeader);
                    String companyId = stringClaim(claims, "companyId");
                    String companyStatus = stringClaim(claims, "companyStatus");
                    if (!companyId.isEmpty()) {
                        reqBuilder.header(HEADER_COMPANY_ID, companyId);
                    }
                    if (!companyStatus.isEmpty()) {
                        reqBuilder.header(HEADER_COMPANY_STATUS, companyStatus);
                    }
                    return chain.filter(sanitizedExchange.mutate().request(reqBuilder.build()).build());
                })
                .onErrorResume(err -> {
                    if (requiresAuth) {
                        return unauthorized(sanitizedExchange, "Access Token không hợp lệ hoặc đã hết hạn.");
                    }
                    return chain.filter(sanitizedExchange);
                });
    }

    private boolean isAuthEndpoint(String path) {
        return path.startsWith("/api/v1/auth/")
                || path.startsWith("/oauth2/")
                || path.startsWith("/login/oauth2/")
                || "/.well-known/jwks.json".equals(path);
    }

    private boolean isProtectedRoute(HttpMethod method, String path) {
        if ("/api/v1/knowledge-sync/github-webhook".equals(path)) {
            return false;
        }
        if (path.startsWith("/api/v1/users/me")
                || path.startsWith("/api/v1/knowledge-sync")
                || path.startsWith("/api/v1/admin/")
                || path.startsWith("/api/v1/recruiter/")
                || path.startsWith("/api/v1/interviews/")) {
            return true;
        }
        return path.startsWith("/api/v1/media") && !HttpMethod.GET.equals(method);
    }

    private boolean hasRole(String rolesHeader, String requiredRole) {
        if (rolesHeader == null || rolesHeader.isBlank()) {
            return false;
        }
        for (String role : rolesHeader.split(",")) {
            if (requiredRole.equals(role.trim())) {
                return true;
            }
        }
        return false;
    }

    private Mono<JWTClaimsSet> verifyJwt(String rawToken) {
        return Mono.fromCallable(() -> SignedJWT.parse(rawToken))
                .flatMap(signedJwt -> {
                    String keyId = signedJwt.getHeader().getKeyID();
                    return resolveJwkSet(keyId)
                            .map(jwkSet -> verifyWithJwkSet(signedJwt, jwkSet));
                });
    }

    private Mono<JWKSet> resolveJwkSet(String keyId) {
        CachedJwks cached = jwksCache.get();
        Instant now = Instant.now();
        boolean cacheFresh = cached != null && cached.expiresAt().isAfter(now);
        boolean keyPresent = cacheFresh && (keyId == null || cached.jwkSet().getKeyByKeyId(keyId) != null);
        if (keyPresent) {
            return Mono.just(cached.jwkSet());
        }

        return webClient.get()
                .uri(jwksUri)
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .bodyToMono(String.class)
                .map(body -> {
                    try {
                        JWKSet parsed = JWKSet.parse(body);
                        jwksCache.set(new CachedJwks(parsed, Instant.now().plus(JWKS_CACHE_TTL)));
                        return parsed;
                    } catch (Exception ex) {
                        throw new IllegalStateException("Invalid JWKS payload", ex);
                    }
                });
    }

    private JWTClaimsSet verifyWithJwkSet(SignedJWT signedJwt, JWKSet jwkSet) {
        try {
            String keyId = signedJwt.getHeader().getKeyID();
            JWK jwk = keyId != null ? jwkSet.getKeyByKeyId(keyId) : jwkSet.getKeys().stream().findFirst().orElse(null);
            if (!(jwk instanceof RSAKey rsaKey)) {
                throw new SecurityException("Matching RSA JWK not found");
            }
            JWSVerifier verifier = new RSASSAVerifier(rsaKey.toRSAPublicKey());
            if (!signedJwt.verify(verifier)) {
                throw new SecurityException("Invalid JWT signature");
            }
            JWTClaimsSet claims = signedJwt.getJWTClaimsSet();
            Date exp = claims.getExpirationTime();
            if (exp == null || exp.before(new Date())) {
                throw new SecurityException("JWT expired");
            }
            return claims;
        } catch (SecurityException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new SecurityException("JWT verification failed", ex);
        }
    }

    private Mono<Void> unauthorized(ServerWebExchange exchange, String detail) {
        return writeProblemResponse(exchange, HttpStatus.UNAUTHORIZED, "Unauthorized", "unauthorized", detail);
    }

    private Mono<Void> forbidden(ServerWebExchange exchange, String detail) {
        return writeProblemResponse(exchange, HttpStatus.FORBIDDEN, "Forbidden", "forbidden", detail);
    }

    private Mono<Void> writeProblemResponse(
            ServerWebExchange exchange,
            HttpStatus status,
            String title,
            String errorCode,
            String detail
    ) {
        exchange.getResponse().setStatusCode(status);
        exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        problem.setType(URI.create("https://api.fullstack-study.local/errors/" + errorCode));
        problem.setInstance(URI.create(exchange.getRequest().getURI().getPath()));
        problem.setProperty("errorCode", errorCode);
        problem.setProperty("timestamp", Instant.now().toString());
        byte[] bytes;
        try {
            bytes = objectMapper.writeValueAsBytes(problem);
        } catch (Exception ex) {
            bytes = ("{\"status\":" + status.value() + ",\"title\":\"" + title + "\",\"detail\":\"" + detail + "\"}")
                    .getBytes(StandardCharsets.UTF_8);
        }
        DataBuffer buffer = exchange.getResponse().bufferFactory().wrap(bytes);
        return exchange.getResponse().writeWith(Mono.just(buffer));
    }

    private String stringClaim(JWTClaimsSet claims, String name) {
        Object value = claims.getClaim(name);
        return value != null ? String.valueOf(value) : "";
    }

    private String rolesClaim(JWTClaimsSet claims) {
        Object raw = claims.getClaim("roles");
        if (raw instanceof List<?> list) {
            return list.stream().map(String::valueOf).collect(Collectors.joining(","));
        }
        return raw != null ? String.valueOf(raw) : "";
    }

    private record CachedJwks(JWKSet jwkSet, Instant expiresAt) {
    }
}
