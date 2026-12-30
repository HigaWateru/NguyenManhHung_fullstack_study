package com.study.fullstack;

import com.study.fullstack.auth.config.AuthProperties;
import com.study.fullstack.progress.controller.ProgressRestController;
import com.study.fullstack.sandbox.client.ProgressServiceClient;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Primary;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Unified single-JVM entrypoint cho phép chạy toàn bộ Backend (`auth-service`, `content-service`,
 * `sandbox-service`, `progress-service`, `media-service`) trên cổng 8080 bằng một lệnh `./gradlew bootRun`,
 * trong khi vẫn giữ nguyên kiến trúc module tách rời để triển khai Microservices khi cần.
 */
@SpringBootApplication
@EnableScheduling
@ComponentScan(
        basePackages = "com.study.fullstack",
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.REGEX,
                pattern = "com\\.study\\.fullstack\\..*\\.\\w+ServiceApplication"
        )
)
@EnableConfigurationProperties(AuthProperties.class)
@EntityScan(basePackages = {
        "com.study.fullstack.auth.entity",
        "com.study.fullstack.content.entity",
        "com.study.fullstack.sandbox.entity",
        "com.study.fullstack.progress.entity"
})
@EnableJpaRepositories(basePackages = {
        "com.study.fullstack.auth.repository",
        "com.study.fullstack.content.repository",
        "com.study.fullstack.sandbox.repository",
        "com.study.fullstack.progress.repository"
})
public class FullstackBackendApplication {

    public static void main(String[] args) {
        SpringApplication.run(FullstackBackendApplication.class, args);
    }

    /**
     * In-process adapter thay thế OpenFeign/Eureka trong chế độ chạy gộp 1 JVM
     * để Sandbox submission đồng bộ trực tiếp sang ProgressController mà không cần mạng.
     */
    @Bean
    @Primary
    public ProgressServiceClient localProgressServiceClient(ProgressRestController progressRestController) {
        return (lessonSlug, payload) -> progressRestController.recordFromSandboxFeign(lessonSlug, payload).getBody();
    }
}
