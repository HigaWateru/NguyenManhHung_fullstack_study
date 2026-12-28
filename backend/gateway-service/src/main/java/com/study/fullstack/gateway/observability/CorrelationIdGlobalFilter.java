package com.study.fullstack.gateway.observability;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/**
 * Ensures every request routed through the API Gateway carries a safe X-Request-Id
 * correlation header and records Micrometer latency timers for Prometheus scraping.
 */
@Component
public class CorrelationIdGlobalFilter implements GlobalFilter, Ordered {

    public static final String HEADER_REQUEST_ID = "X-Request-Id";
    private static final Pattern SAFE_REQUEST_ID = Pattern.compile("^[a-zA-Z0-9._-]{8,64}$");

    private final MeterRegistry meterRegistry;

    @Autowired
    public CorrelationIdGlobalFilter(@Autowired(required = false) MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
    }

    @Override
    public int getOrder() {
        return -200;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String incoming = exchange.getRequest().getHeaders().getFirst(HEADER_REQUEST_ID);
        String requestId = (incoming != null && SAFE_REQUEST_ID.matcher(incoming.trim()).matches())
                ? incoming.trim()
                : UUID.randomUUID().toString();

        ServerHttpRequest mutatedRequest = exchange.getRequest().mutate()
                .header(HEADER_REQUEST_ID, requestId)
                .build();
        ServerWebExchange mutatedExchange = exchange.mutate().request(mutatedRequest).build();
        mutatedExchange.getResponse().getHeaders().set(HEADER_REQUEST_ID, requestId);

        long startNanos = System.nanoTime();
        String method = mutatedRequest.getMethod() != null ? mutatedRequest.getMethod().name() : "UNKNOWN";
        String path = mutatedRequest.getURI().getPath();

        return chain.filter(mutatedExchange).doFinally(signalType -> {
            if (meterRegistry != null) {
                int statusCode = mutatedExchange.getResponse().getStatusCode() != null
                        ? mutatedExchange.getResponse().getStatusCode().value()
                        : 200;
                long elapsedNanos = Math.max(0L, System.nanoTime() - startNanos);
                Timer.builder("gateway.http.requests")
                        .tag("method", method)
                        .tag("status", String.valueOf(statusCode))
                        .tag("segment", extractSegment(path))
                        .register(meterRegistry)
                        .record(elapsedNanos, TimeUnit.NANOSECONDS);
            }
        });
    }

    private static String extractSegment(String path) {
        if (path == null || path.isBlank()) {
            return "root";
        }
        String[] parts = path.split("/");
        if (parts.length >= 4 && "api".equals(parts[1]) && "v1".equals(parts[2])) {
            return parts[3];
        }
        return parts.length >= 2 && !parts[1].isBlank() ? parts[1] : "root";
    }
}
