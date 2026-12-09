package com.study.fullstack.configserver;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.config.server.EnableConfigServer;

/**
 * Spring Cloud Config Server (Port 8888) — Quản trị cấu hình tập trung
 * áp dụng kiến thức từ Knowledge Base/2-Backend/Spring-Boot-Microservices.md
 */
@SpringBootApplication
@EnableConfigServer
public class ConfigServerApplication {
    public static void main(String[] args) {
        SpringApplication.run(ConfigServerApplication.class, args);
    }
}

