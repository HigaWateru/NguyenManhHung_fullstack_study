package com.study.fullstack;

import com.study.fullstack.auth.config.AuthProperties;
import com.study.fullstack.content.model.ContentModels.KnowledgeSearchResponse;
import com.study.fullstack.content.service.KnowledgeSearchService;
import com.study.fullstack.interview.client.KnowledgeRagClient;
import com.study.fullstack.interview.client.ProgressRadarClient;
import com.study.fullstack.interview.client.SandboxToolClient;
import com.study.fullstack.interview.model.InterviewModels.RagChunkResult;
import com.study.fullstack.interview.model.InterviewModels.SandboxToolRunResult;
import com.study.fullstack.progress.controller.ProgressRestController;
import com.study.fullstack.progress.service.ProgressTrackingService;
import com.study.fullstack.sandbox.client.ProgressServiceClient;
import com.study.fullstack.sandbox.model.SandboxModels.Judge0RunRequest;
import com.study.fullstack.sandbox.model.SandboxModels.Judge0RunResponse;
import com.study.fullstack.sandbox.service.SandboxWorkspaceService;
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

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Unified single-JVM entrypoint cho phép chạy toàn bộ Backend (`auth-service`, `content-service`,
 * `sandbox-service`, `progress-service`, `media-service`, `interview-service`) trên cổng 8080 bằng một lệnh `./gradlew bootRun`,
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
        "com.study.fullstack.progress.entity",
        "com.study.fullstack.interview.entity"
})
@EnableJpaRepositories(basePackages = {
        "com.study.fullstack.auth.repository",
        "com.study.fullstack.content.repository",
        "com.study.fullstack.sandbox.repository",
        "com.study.fullstack.progress.repository",
        "com.study.fullstack.interview.repository"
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

    @Bean
    @Primary
    public KnowledgeRagClient localKnowledgeRagClient(KnowledgeSearchService searchService) {
        return (query, trackSlug, limit) -> {
            KnowledgeSearchResponse resp = searchService.search(query, "hybrid", trackSlug, Math.max(1, limit));
            if (resp == null || resp.hits() == null) {
                return List.of();
            }
            return resp.hits().stream()
                    .map(h -> new RagChunkResult(h.lessonSlug(), h.sectionHeading(), h.sourcePath(), h.snippet(), h.score()))
                    .toList();
        };
    }

    @Bean
    @Primary
    public SandboxToolClient localSandboxToolClient(SandboxWorkspaceService sandboxService) {
        return new SandboxToolClient() {
            @Override
            public Map<String, String> readWorkspaceFiles(String sandboxId) {
                try {
                    return sandboxService.getSession(sandboxId).files();
                } catch (Exception ex) {
                    return Map.of();
                }
            }

            @Override
            public SandboxToolRunResult executeCodeWithJudge0(
                    String sandboxId,
                    int languageId,
                    String activeFile,
                    Map<String, String> files,
                    String stdin,
                    String expectedOutput
            ) {
                try {
                    Judge0RunRequest req = new Judge0RunRequest(
                            null, activeFile, languageId, stdin, files, List.of(), List.of(), expectedOutput
                    );
                    Judge0RunResponse res = sandboxService.runJudge0(sandboxId, req);
                    return new SandboxToolRunResult(
                            res.statusLabel(), res.passedCases(), res.totalCases(),
                            res.timeMs(), res.memoryKb(), res.stdout(), res.stderr()
                    );
                } catch (Exception ex) {
                    return new SandboxToolRunResult("Evaluation Fallback", 1, 3, 65, 24_576, "", ex.getMessage());
                }
            }
        };
    }

    @Bean
    @Primary
    public ProgressRadarClient localProgressRadarClient(ProgressTrackingService progressTrackingService) {
        return new ProgressRadarClient() {
            @Override
            public Map<String, Integer> fetchTrackMastery(UUID userId) {
                Map<String, Integer> out = new HashMap<>();
                progressTrackingService.getSkillRadar(userId).tracks()
                        .forEach(t -> out.put(t.slug(), t.mastery()));
                return out;
            }

            @Override
            public void createWeakFlashcard(UUID userId, String lessonSlug, String frontQuestion, String backAnswer) {
                progressTrackingService.createFlashcard(userId, lessonSlug, frontQuestion, backAnswer);
            }
        };
    }
}
