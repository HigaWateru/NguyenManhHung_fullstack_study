package com.study.fullstack.auth.service;

import com.study.fullstack.auth.config.AuthProperties;
import com.study.fullstack.auth.exception.AuthProblemException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Rate limiter cho các endpoint xác thực nhạy cảm (`login`, `register`).
 * Ưu tiên dùng Redis (Lua atomic INCR + EXPIRE); tự động chuyển sang bộ đếm in-memory
 * nếu Redis không được bật hoặc tạm thời mất kết nối.
 */
@Service
public class AuthRateLimiterService {

    private static final Logger log = LoggerFactory.getLogger(AuthRateLimiterService.class);
    private static final long REDIS_BACKOFF_SECONDS = 30;
    private static final int LOCAL_PRUNE_THRESHOLD = 1024;

    @SuppressWarnings("rawtypes")
    private static final DefaultRedisScript<List> INCREMENT_SCRIPT = buildIncrementScript();

    private final AuthProperties properties;
    private final ObjectProvider<StringRedisTemplate> redisTemplateProvider;
    private final ConcurrentHashMap<String, WindowBucket> localBuckets = new ConcurrentHashMap<>();
    private final AtomicReference<Instant> redisBackoffUntil = new AtomicReference<>(Instant.EPOCH);

    public AuthRateLimiterService(
            AuthProperties properties,
            ObjectProvider<StringRedisTemplate> redisTemplateProvider
    ) {
        this.properties = properties;
        this.redisTemplateProvider = redisTemplateProvider;
    }

    public void checkLoginLimit(String clientIp, String email) {
        if (!properties.isRateLimitEnabled()) {
            return;
        }
        String normalizedIp = normalizeIp(clientIp);
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase();
        int maxRequests = Math.max(1, properties.getLoginRateLimitMaxRequests());
        long windowSeconds = Math.max(1, properties.getLoginRateLimitWindowSeconds());

        enforceBucket("auth:rl:login:acct:" + normalizedIp + ":" + normalizedEmail, maxRequests, windowSeconds);
        enforceBucket("auth:rl:login:ip:" + normalizedIp, Math.max(maxRequests * 2, 20), windowSeconds);
    }

    public void checkRegisterLimit(String clientIp) {
        if (!properties.isRateLimitEnabled()) {
            return;
        }
        String normalizedIp = normalizeIp(clientIp);
        int maxRequests = Math.max(1, properties.getRegisterRateLimitMaxRequests());
        long windowSeconds = Math.max(1, properties.getRegisterRateLimitWindowSeconds());

        enforceBucket("auth:rl:register:ip:" + normalizedIp, maxRequests, windowSeconds);
    }

    public void resetLocalBuckets() {
        localBuckets.clear();
    }

    private void enforceBucket(String key, int limit, long windowSeconds) {
        CounterResult result = tryRedisIncrement(key, windowSeconds);
        if (result == null) {
            result = incrementLocal(key, windowSeconds);
        }
        if (result.count() > limit) {
            long retryAfter = Math.max(1L, result.retryAfterSeconds());
            throw new AuthProblemException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "rate-limit-exceeded",
                    "Quá nhiều yêu cầu xác thực",
                    "Bạn đã gửi quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau "
                            + retryAfter + " giây.",
                    retryAfter,
                    Map.of(
                            "limit", limit,
                            "windowSeconds", windowSeconds
                    )
            );
        }
    }

    @SuppressWarnings("unchecked")
    private CounterResult tryRedisIncrement(String key, long windowSeconds) {
        if (!properties.isRateLimitRedisEnabled()) {
            return null;
        }
        StringRedisTemplate redisTemplate = redisTemplateProvider.getIfAvailable();
        if (redisTemplate == null) {
            return null;
        }
        Instant now = Instant.now();
        Instant backoffUntil = redisBackoffUntil.get();
        if (backoffUntil.isAfter(now)) {
            return null;
        }
        try {
            List<Object> response = redisTemplate.execute(
                    INCREMENT_SCRIPT,
                    List.of(key),
                    String.valueOf(windowSeconds)
            );
            if (response == null || response.size() < 2) {
                return null;
            }
            long count = toLong(response.get(0), 1L);
            long ttl = Math.max(1L, toLong(response.get(1), windowSeconds));
            return new CounterResult(count, ttl);
        } catch (RuntimeException ex) {
            Instant nextBackoff = now.plusSeconds(REDIS_BACKOFF_SECONDS);
            if (redisBackoffUntil.compareAndSet(backoffUntil, nextBackoff)) {
                log.warn(
                        "Redis rate limiter unavailable ({}). Falling back to in-memory limiter for {}s.",
                        ex.getMessage(),
                        REDIS_BACKOFF_SECONDS
                );
            }
            return null;
        }
    }

    private CounterResult incrementLocal(String key, long windowSeconds) {
        Instant now = Instant.now();
        if (localBuckets.size() > LOCAL_PRUNE_THRESHOLD) {
            localBuckets.entrySet().removeIf(entry -> !entry.getValue().windowExpiresAt.isAfter(now));
        }

        WindowBucket bucket = localBuckets.computeIfAbsent(
                key,
                ignored -> new WindowBucket(now.plusSeconds(windowSeconds))
        );
        synchronized (bucket) {
            if (!bucket.windowExpiresAt.isAfter(now)) {
                bucket.count = 0;
                bucket.windowExpiresAt = now.plusSeconds(windowSeconds);
            }
            bucket.count += 1;
            long remainingSeconds = Math.max(1L, Duration.between(now, bucket.windowExpiresAt).toSeconds());
            return new CounterResult(bucket.count, remainingSeconds);
        }
    }

    private String normalizeIp(String clientIp) {
        if (clientIp == null || clientIp.isBlank()) {
            return "unknown";
        }
        String trimmed = clientIp.trim();
        return trimmed.length() > 64 ? trimmed.substring(0, 64) : trimmed;
    }

    private long toLong(Object value, long fallback) {
        if (value instanceof Number num) {
            return num.longValue();
        }
        if (value instanceof String str) {
            try {
                return Long.parseLong(str);
            } catch (NumberFormatException ignored) {
                return fallback;
            }
        }
        return fallback;
    }

    @SuppressWarnings("rawtypes")
    private static DefaultRedisScript<List> buildIncrementScript() {
        DefaultRedisScript<List> script = new DefaultRedisScript<>();
        script.setResultType(List.class);
        script.setScriptText("""
                local current = redis.call('INCR', KEYS[1])
                if current == 1 then
                  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
                end
                local ttl = redis.call('TTL', KEYS[1])
                if ttl < 0 then
                  ttl = tonumber(ARGV[1])
                end
                return {current, ttl}
                """);
        return script;
    }

    private static final class WindowBucket {
        long count;
        Instant windowExpiresAt;

        WindowBucket(Instant windowExpiresAt) {
            this.windowExpiresAt = windowExpiresAt;
        }
    }

    private record CounterResult(long count, long retryAfterSeconds) {
    }
}
