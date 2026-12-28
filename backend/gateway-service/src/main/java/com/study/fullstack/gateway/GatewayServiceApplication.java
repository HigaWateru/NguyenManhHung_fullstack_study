package com.study.fullstack.gateway;

import com.study.fullstack.gateway.config.GatewayRateLimitProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;

/**
 * Spring Cloud Gateway (Port 8080) — Cổng định tuyến Reactive Non-blocking (Netty)
 * tích hợp Netflix Eureka Service Discovery, Client-side Load Balancing (lb://),
 * JWKS RS256 Auth Filter, Tiered Rate Limiter & Micrometer Prometheus.
 */
@SpringBootApplication
@EnableDiscoveryClient
@EnableConfigurationProperties(GatewayRateLimitProperties.class)
public class GatewayServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(GatewayServiceApplication.class, args);
    }
}
