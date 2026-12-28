package com.study.fullstack.sandbox;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Sandbox Service (Port 8082) — Quản lý môi trường thực hành Web IDE & Terminal.
 * Áp dụng @EnableDiscoveryClient (Eureka) và @EnableFeignClients (OpenFeign + Resilience4j)
 * từ Knowledge Base/2-Backend/Spring-Boot-Microservices.md.
 */
@SpringBootApplication(scanBasePackages = {"com.study.fullstack.sandbox", "com.study.fullstack.common"})
@EnableDiscoveryClient
@EnableFeignClients
@EnableScheduling
public class SandboxServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(SandboxServiceApplication.class, args);
    }
}
