package com.study.fullstack;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.auth.rate-limit-redis-enabled=false",
        "management.prometheus.metrics.export.enabled=true",
        "management.endpoint.prometheus.enabled=true"
})
@AutoConfigureMockMvc
class UnifiedBackendIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void unifiedBackendServesAuthContentSandboxProgressAndMediaInOneJvm() throws Exception {
        // 1. Auth module: login with seeded QA user + protected profile check
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "learner@fullstack.local",
                                "password", "Study@2026",
                                "rememberMe", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.user.fullName").value("Nguyễn Minh Anh"))
                .andReturn();

        String accessToken = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(get("/api/v1/users/me/profile"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/users/me/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("learner@fullstack.local"));

        // 2. Preferences + Content module: tracks, enriched level/role courses & preference save
        mockMvc.perform(get("/api/v1/users/me/preferences")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetLevel").value("Middle"));

        mockMvc.perform(put("/api/v1/users/me/preferences")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetRole", "Frontend Engineer",
                                "preferredLanguages", java.util.List.of("TypeScript"),
                                "targetLevel", "Fresher",
                                "onboardingCompleted", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetLevel").value("Fresher"));

        mockMvc.perform(get("/api/v1/tracks"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThan(0))));

        mockMvc.perform(get("/api/v1/courses")
                        .param("level", "Fresher")
                        .param("role", "Backend Engineer"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].slug").value("role-backend-fresher"));

        mockMvc.perform(get("/api/v1/lessons/docker-containerization/exercises"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].executionMode").value("DEVOPS_PTY_SANDBOX"));

        // 2B. FR-05 & FR-06: Knowledge Base hybrid search + sync history endpoints
        mockMvc.perform(get("/api/v1/knowledge/search")
                        .param("q", "N+1 hibernate")
                        .param("mode", "hybrid"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hits", hasSize(greaterThan(0))));

        mockMvc.perform(get("/api/v1/knowledge-sync/history"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalChunks").value(greaterThan(0)))
                .andExpect(jsonPath("$.logs", hasSize(greaterThan(0))));

        // 3. Sandbox + Judge0 + Linux Terminal + Progress module
        mockMvc.perform(get("/api/v1/sandboxes/runtime-status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linuxTerminalMode").value("STATEFUL_POSIX_SHELL"))
                .andExpect(jsonPath("$.localJdk21Available").value(true))
                .andExpect(jsonPath("$.idleTimeoutMinutes").value(20));

        MvcResult sandboxCreate = mockMvc.perform(post("/api/v1/sandboxes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "lessonSlug", "spring-boot-microservices",
                                "exerciseId", "ex-sb-1",
                                "environment", "java-gradle"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode sandboxJson = objectMapper.readTree(sandboxCreate.getResponse().getContentAsString());
        String sandboxId = sandboxJson.get("sandboxId").asText();

        mockMvc.perform(post("/api/v1/sandboxes/" + sandboxId + "/judge0/run")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "exerciseId", "ex-sb-1",
                                "activeFile", "Main.java",
                                "languageId", 91,
                                "files", Map.of("Main.java", "public class Main { public static void main(String[] a) { System.out.println(\"OK\"); } }"),
                                "checklist", java.util.List.of("Khai bao class Main")
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statusId").value(3))
                .andExpect(jsonPath("$.submission.allPassed").value(true));

        mockMvc.perform(post("/api/v1/sandboxes/" + sandboxId + "/judge0/batch")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "exerciseId", "ex-sb-1",
                                "activeFile", "Main.java",
                                "languageId", 91,
                                "files", Map.of("Main.java", "public class Main { public static void main(String[] a) { System.out.println(\"BATCH_OK\"); } }"),
                                "testCases", java.util.List.of(Map.of("name", "Default", "stdin", "", "expectedOutput", "BATCH_OK"))
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passedCases").value(1))
                .andExpect(jsonPath("$.score").value(100));

        mockMvc.perform(put("/api/v1/sandboxes/judge0/callback")
                        .header("X-Auth-Token", "local-judge0-dev-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", "cb-tok-1",
                                "statusId", 3,
                                "statusDescription", "Accepted",
                                "stdout", "T0s="
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acknowledged").value(true));

        mockMvc.perform(post("/api/v1/sandboxes/" + sandboxId + "/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "exerciseId", "ex-sb-1",
                                "checklist", java.util.List.of("Workspace check"),
                                "files", Map.of(
                                        "Main.java", "public class Main { public static void main(String[] a) { System.out.println(\"OK\"); } }",
                                        "Dockerfile", "FROM eclipse-temurin:21-jre-alpine\nWORKDIR /app\nUSER appuser\n"
                                ),
                                "verificationRules", java.util.List.of(Map.of("label", "Non-root Dockerfile", "type", "LINUX_LINT", "pattern", "hadolint"))
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exitCode").value(0))
                .andExpect(jsonPath("$.submission.allPassed").value(true));

        mockMvc.perform(post("/api/v1/sandboxes/" + sandboxId + "/terminal")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "command", "touch lab-note.txt"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exitCode").value(0))
                .andExpect(jsonPath("$.updatedFiles['lab-note.txt']").exists());

        mockMvc.perform(delete("/api/v1/sandboxes/" + sandboxId + "/files")
                        .param("path", "lab-note.txt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.files['lab-note.txt']").doesNotExist());

        mockMvc.perform(get("/api/v1/sandboxes/" + sandboxId + "/executions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThan(0))));

        mockMvc.perform(post("/api/v1/sandboxes/" + sandboxId + "/submissions"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.allPassed").value(true));

        mockMvc.perform(get("/api/v1/users/me/progress"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].lessonSlug").value("spring-boot-microservices"))
                .andExpect(jsonPath("$[0].status").value("COMPLETED"));

        // 3B. FR-11..FR-13: Persistent Notes, Skill Radar & SM-2 Flashcards scoped by Bearer JWT userId
        mockMvc.perform(get("/api/v1/users/me/progress/skill-radar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tracks", hasSize(7)));

        MvcResult noteCreate = mockMvc.perform(post("/api/v1/users/me/notes")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "lessonSlug", "react-core",
                                "content", "Note test JWT isolation"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String noteId = objectMapper.readTree(noteCreate.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/v1/users/me/notes")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .param("lessonSlug", "react-core"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(noteId));

        mockMvc.perform(delete("/api/v1/users/me/notes/" + noteId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isNoContent());

        MvcResult queueRes = mockMvc.perform(get("/api/v1/users/me/review-queue")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThan(0))))
                .andReturn();
        String cardId = objectMapper.readTree(queueRes.getResponse().getContentAsString()).get(0).get("id").asText();

        mockMvc.perform(post("/api/v1/users/me/review-queue/" + cardId + "/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("rating", "easy"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.repetitions").value(1))
                .andExpect(jsonPath("$.intervalDays").value(4));

        // 4. Media module: lesson video lookup
        mockMvc.perform(get("/api/v1/media/lessons/spring-boot-microservices/video"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lessonSlug").value("spring-boot-microservices"));

        // 4B. FR-14..FR-19 & FR-18B: AI Interview module in unified JVM
        MvcResult interviewStart = mockMvc.perform(post("/api/v1/interviews/sessions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "trackSlug", "2-backend",
                                "targetRole", "Backend Java Engineer",
                                "targetLevel", "Middle",
                                "mode", "MIXED_FULL_LOOP",
                                "communicationMode", "VOICE",
                                "interviewLanguage", "vi",
                                "interviewerPersona", "RECRUITER_FEMALE"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.currentPhase").value("GREETING_INTRO"))
                .andReturn();
        String interviewSessionId = objectMapper.readTree(interviewStart.getResponse().getContentAsString())
                .get("sessionId").asText();

        mockMvc.perform(post("/api/v1/interviews/sessions/" + interviewSessionId + "/messages")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "content", "Xin chào chị, em là Minh Anh, hiện làm việc với Java Spring Boot và React.",
                                "inputChannel", "VOICE"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentPhase").value("CAREER_GOALS"));

        mockMvc.perform(post("/api/v1/interviews/sessions/" + interviewSessionId + "/finish")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questionAnalyses", hasSize(greaterThan(0))))
                .andExpect(jsonPath("$.careerFit.estimatedLevel").isNotEmpty());

        mockMvc.perform(get("/api/v1/interviews/sessions/" + interviewSessionId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scorecard.overallScore").value(greaterThan(0)));

        mockMvc.perform(post("/api/v1/interviews/sessions/" + interviewSessionId + "/flashcards/sync")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.syncedCount").value(greaterThan(0)));

        mockMvc.perform(get("/api/v1/users/me/career-fit")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.evaluatedSessions").value(greaterThan(0)));

        // 5. FR-25 Observability: Actuator health & Prometheus scrape endpoint
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/actuator/prometheus"))
                .andExpect(status().isOk());
    }
}
