package com.study.fullstack.gateway.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.gateway.config.GatewayRateLimitProperties;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Tiered API Gateway Rate Limiter running immediately after {@link JwtGatewayGlobalFilter}
 * so authenticated requests are keyed by verified X-User-Id and anonymous requests by client IP.
 * Uses an atomic Redis Lua script with automatic fallback to an in-memory fixed-window limiter.
 */
@Component
public class GatewayRateLimiterGlobalFilter implements GlobalFilter, Ordered {

    private static final String HEADER_USER_ID = "X-User-Id";
    private static final String ENGINE_REDIS = "REDIS_LUA";
    private static final String ENGINE_LOCAL = "IN_MEMORY_FALLBACK";

    private static final RedisScript<Long> INCREMENT_WITH_EXPIRE_SCRIPT = new DefaultRedisScript<>(
            "local c = redis.call('INCR', KEYS[1]) "
                    + "if c == 1 then redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1])) end "
                    + "return c",
            Long.class
    );

    private final GatewayRateLimitProperties properties;
    private final ReactiveStringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final MeterRegistry meterRegistry;
    private final Map<String, LocalWindowBucket> localBuckets = new ConcurrentHashMap<>();

    @Autowired
    public GatewayRateLimiterGlobalFilter(
            GatewayRateLimitProperties properties,
            @Autowired(required = false) ReactiveStringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Autowired(required = false) MeterRegistry meterRegistry
    ) {
        this.properties = properties;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.meterRegistry = meterRegistry;
    }

    @Override
    public int getOrder() {
        return -50;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        if (!properties.isEnabled()) {
            return chain.filter(exchange);
        }

        ServerHttpRequest request = exchange.getRequest();
        if (HttpMethod.OPTIONS.equals(request.getMethod())) {
            return chain.filter(exchange);
        }

        String path = request.getURI().getPath();
        if (isExcluded(path)) {
            return chain.filter(exchange);
        }

        RateTier tier = resolveTier(path);
        String identity = resolveIdentityKey(request);
        String bucketKey = "gw:rl:" + tier.name().toLowerCase() + ":" + identity;
        int limit = tierLimit(tier);
        int windowSeconds = tierWindowSeconds(tier);

        return checkQuota(bucketKey, limit, windowSeconds)
                .flatMap(result -> {
                    exchange.getResponse().getHeaders().set("X-RateLimit-Limit", String.valueOf(limit));
                    exchange.getResponse().getHeaders().set("X-RateLimit-Remaining", String.valueOf(Math.max(0, result.remaining())));
                    exchange.getResponse().getHeaders().set("X-RateLimit-Tier", tier.name());
                    exchange.getResponse().getHeaders().set("X-RateLimit-Engine", result.engine());

                    recordMetric(tier.name(), result.allowed() ? "allowed" : "blocked", result.engine());

                    if (!result.allowed()) {
                        return tooManyRequests(exchange, tier, result.retryAfterSeconds());
                    }
                    return chain.filter(exchange);
                });
    }

    public RateTier resolveTier(String path) {
        if (path == null) {
            return RateTier.GENERAL;
        }
        if (path.startsWith("/api/v1/auth/login")
                || path.startsWith("/api/v1/auth/register")
                || path.startsWith("/api/v1/auth/refresh")
                || path.startsWith("/api/v1/auth/password")) {
            return RateTier.AUTH;
        }
        if (path.startsWith("/api/v1/sandboxes/")
                && (path.contains("/judge0/")
                || path.endsWith("/verify")
                || path.endsWith("/submissions"))) {
            return RateTier.JUDGE0;
        }
        if (path.startsWith("/api/v1/interviews/")) {
            return RateTier.LLM;
        }
        return RateTier.GENERAL;
    }

    public String resolveIdentityKey(ServerHttpRequest request) {
        String userId = request.getHeaders().getFirst(HEADER_USER_ID);
        if (userId != null && !userId.isBlank()) {
            return "user:" + userId.trim();
        }
        String forwarded = request.getHeaders().getFirst("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String firstIp = forwarded.split(",")[0].trim();
            if (!firstIp.isEmpty()) {
                return "ip:" + firstIp;
            }
        }
        InetSocketAddress remote = request.getRemoteAddress();
        if (remote != null && remote.getAddress() != null) {
            return "ip:" + remote.getAddress().getHostAddress();
        }
        return "ip:unknown";
    }

    private boolean isExcluded(String path) {
        return path.startsWith("/actuator/")
                || "/.well-known/jwks.json".equals(path)
                || path.startsWith("/oauth2/")
                || path.startsWith("/login/oauth2/");
    }

    private int tierLimit(RateTier tier) {
        return switch (tier) {
            case AUTH -> Math.max(1, properties.getAuthMaxRequests());
            case JUDGE0 -> Math.max(1, properties.getJudge0MaxRequests());
            case LLM -> Math.max(1, properties.getLlmMaxRequests());
            case GENERAL -> Math.max(1, properties.getGeneralMaxRequests());
        };
    }

    private int tierWindowSeconds(RateTier tier) {
        return switch (tier) {
            case AUTH -> Math.max(1, properties.getAuthWindowSeconds());
            case JUDGE0 -> Math.max(1, properties.getJudge0WindowSeconds());
            case LLM -> Math.max(1, properties.getLlmWindowSeconds());
            case GENERAL -> Math.max(1, properties.getGeneralWindowSeconds());
        };
    }

    private Mono<RateLimitResult> checkQuota(String key, int limit, int windowSeconds) {
        if (!properties.isRedisEnabled() || redisTemplate == null) {
            return Mono.just(checkLocalFallback(key, limit, windowSeconds));
        }

        return redisTemplate
                .execute(INCREMENT_WITH_EXPIRE_SCRIPT, List.of(key), List.of(String.valueOf(windowSeconds)))
                .next()
                .timeout(Duration.ofMillis(Math.max(100, properties.getRedisTimeoutMs())))
                .map(count -> {
                    long current = count != null ? count : 1L;
                    boolean allowed = current <= limit;
                    long remaining = Math.max(0, limit - current);
                    return new RateLimitResult(allowed, (int) remaining, windowSeconds, ENGINE_REDIS);
                })
                .onErrorResume(ex -> Mono.just(checkLocalFallback(key, limit, windowSeconds)));
    }

    private RateLimitResult checkLocalFallback(String key, int limit, int windowSeconds) {
        Instant now = Instant.now();
        long windowMillis = windowSeconds * 1000L;

        LocalWindowBucket bucket = localBuckets.compute(key, (k, existing) -> {
            if (existing == null || existing.expiresAtEpochMs <= now.toEpochMilli()) {
                return new LocalWindowBucket(now.toEpochMilli() + windowMillis, new AtomicInteger(0));
            }
            return existing;
        });

        int count = bucket.counter.incrementAndGet();
        boolean allowed = count <= limit;
        int remaining = Math.max(0, limit - count);
        int retryAfter = (int) Math.max(1, (bucket.expiresAtEpochMs - now.toEpochMilli() + 999L) / 1000L);

        if (localBuckets.size() > 10_000) {
            long cutoff = now.toEpochMilli();
            localBuckets.entrySet().removeIf(entry -> entry.getValue().expiresAtEpochMs <= cutoff);
        }

        return new RateLimitResult(allowed, remaining, retryAfter, ENGINE_LOCAL);
    }

    private void recordMetric(String tier, String outcome, String engine) {
        if (meterRegistry == null) {
            return;
        }
        Counter.builder("gateway.rate.limit.requests")
                .tag("tier", tier)
                .tag("outcome", outcome)
                .tag("engine", engine)
                .register(meterRegistry)
                .increment();
    }

    private Mono<Void> tooManyRequests(ServerWebExchange exchange, RateTier tier, int retryAfterSeconds) {
        exchange.getResponse().setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
        exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        exchange.getResponse().getHeaders().set(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds));

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.TOO_MANY_REQUESTS,
                "Bạn đã vượt quá giới hạn tần suất yêu cầu cho nhóm API " + tier.name()
                        + ". Vui lòng thử lại sau " + retryAfterSeconds + " giây."
        );
        problem.setTitle("Too Many Requests");
        problem.setType(URI.create("https://api.fullstack-study.local/errors/rate-limit-exceeded"));
        problem.setInstance(URI.create(exchange.getRequest().getURI().getPath()));
        problem.setProperty("errorCode", "rate-limit-exceeded");
        problem.setProperty("tier", tier.name());
        problem.setProperty("retryAfterSeconds", retryAfterSeconds);
        problem.setProperty("timestamp", Instant.now().toString());

        byte[] bytes;
        try {
            bytes = objectMapper.writeValueAsBytes(problem);
        } catch (Exception ex) {
            bytes = "{\"status\":429,\"title\":\"Too Many Requests\",\"errorCode\":\"rate-limit-exceeded\"}"
                    .getBytes(StandardCharsets.UTF_8);
        }
        DataBuffer buffer = exchange.getResponse().bufferFactory().wrap(bytes);
        return exchange.getResponse().writeWith(Mono.just(buffer));
    }

    public enum RateTier {
        AUTH,
        JUDGE0,
        LLM,
        GENERAL
    }

    private record LocalWindowBucket(long expiresAtEpochMs, AtomicInteger counter) {}

    private record RateLimitResult(boolean allowed, int remaining, int retryAfterSeconds, String engine) {}
}
