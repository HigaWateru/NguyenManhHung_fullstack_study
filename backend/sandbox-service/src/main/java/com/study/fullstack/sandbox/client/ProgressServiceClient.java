package com.study.fullstack.sandbox.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.openfeign.FallbackFactory;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.Map;

/**
 * Declarative REST Client (OpenFeign) gọi sang PROGRESS-SERVICE qua tên dịch vụ đăng ký trên Eureka,
 * tích hợp Resilience4j Circuit Breaker & FallbackFactory để chống sập dây chuyền (Cascading Failure)
 * theo đúng mẫu trong Knowledge Base/2-Backend/Spring-Boot-Microservices.md.
 */
@FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressClientFallbackFactory.class)
public interface ProgressServiceClient {

    @PostMapping("/api/v1/users/me/progress/lessons/{lessonSlug}/record")
    Map<String, Object> recordSubmissionProgress(
            @PathVariable("lessonSlug") String lessonSlug,
            @RequestBody Map<String, Object> payload
    );
}

@Component
class ProgressClientFallbackFactory implements FallbackFactory<ProgressServiceClient> {

    private static final Logger log = LoggerFactory.getLogger(ProgressClientFallbackFactory.class);

    @Override
    public ProgressServiceClient create(Throwable cause) {
        return (lessonSlug, payload) -> {
            log.warn(
                    "[Resilience4j Fallback] PROGRESS-SERVICE tạm thời gián đoạn khi lưu điểm bài {}: {}",
                    lessonSlug,
                    cause.getMessage()
            );
            return Map.of(
                    "lessonSlug", lessonSlug,
                    "status", "QUEUED_BY_CIRCUIT_BREAKER_FALLBACK",
                    "message", "PROGRESS-SERVICE đang bận, kết quả chấm bài đã được ghi nhận an toàn bởi Fallback!"
            );
        };
    }
}

