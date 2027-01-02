package com.study.fullstack.interview;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class InterviewOrchestrationAndCareerFitTest {

    private static final String USER_A = "11111111-1111-1111-1111-111111111111";
    private static final String USER_B = "22222222-2222-2222-2222-222222222222";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private com.study.fullstack.interview.service.InterviewOrchestrationService orchestrationService;

    @Test
    void fullNaturalLifecycleWithVoiceModeCodeToolAndOwnerOnlyCareerFit() throws Exception {
        // 1. Start natural VOICE interview
        MvcResult startRes = mockMvc.perform(post("/api/v1/interviews/sessions")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "trackSlug", "2-backend",
                                "targetRole", "Backend Java Engineer",
                                "targetLevel", "Middle",
                                "mode", "MIXED_FULL_LOOP",
                                "communicationMode", "VOICE",
                                "interviewLanguage", "vi",
                                "interviewerPersona", "RECRUITER_FEMALE",
                                "programmingLanguage", "java"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.communicationMode").value("VOICE"))
                .andExpect(jsonPath("$.currentPhase").value("GREETING_INTRO"))
                .andExpect(jsonPath("$.messages", hasSize(1)))
                .andReturn();

        String sessionId = objectMapper.readTree(startRes.getResponse().getContentAsString()).get("sessionId").asText();

        // 2. Intro turn -> moves to CAREER_GOALS
        mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/messages")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "content", "Xin chào chị, em là Minh Anh, hiện có 2 năm kinh nghiệm làm Spring Boot và PostgreSQL.",
                                "inputChannel", "VOICE"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentPhase").value("CAREER_GOALS"))
                .andExpect(jsonPath("$.assistantMessage.content").isNotEmpty());

        // 3. Goals turn -> moves to CORE_TECHNICAL (with RAG citation)
        mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/messages")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "content", "Mục tiêu 2 năm tới của em là vững về kiến trúc microservices chịu tải cao và tối ưu cơ sở dữ liệu.",
                                "inputChannel", "VOICE"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentPhase").value("CORE_TECHNICAL"))
                .andExpect(jsonPath("$.assistantMessage.citationSlug").isNotEmpty());

        // 4. OWNER_ONLY check: USER_B cannot access USER_A's session
        mockMvc.perform(get("/api/v1/interviews/sessions/" + sessionId)
                        .header("X-User-Id", USER_B))
                .andExpect(status().isForbidden());

        // 5. @Tool review code (calls read_workspace_files + Judge0 + retrieve_kb_context) & checks maxToolSteps=5
        mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/tools/review-code")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "sandboxId", "sbx-test",
                                "languageId", 91,
                                "activeFile", "Main.java",
                                "files", Map.of("Main.java", "public class Main { public static void main(String[] args) { for (int i=0;i<5;i++) { for (int j=0;j<5;j++) System.out.println(i+j); } } }")
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.toolStepsUsed").value(1))
                .andExpect(jsonPath("$.judge0Report.passedCases").value(greaterThan(0)))
                .andExpect(jsonPath("$.assistantMessage.content", containsString("O(n^2)")));

        // Exhaust remaining tool steps (2..5) and verify 6th call is blocked with 429
        for (int step = 2; step <= 5; step++) {
            mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/tools/review-code")
                            .header("X-User-Id", USER_A)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "sandboxId", "sbx-test",
                                    "languageId", 91,
                                    "activeFile", "Main.java",
                                    "files", Map.of("Main.java", "public class Main { public static void main(String[] args) { System.out.println(\"ok\"); } }")
                            ))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.toolStepsUsed").value(step));
        }
        mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/tools/review-code")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "sandboxId", "sbx-test",
                                "languageId", 91,
                                "activeFile", "Main.java",
                                "files", Map.of("Main.java", "public class Main {}")
                        ))))
                .andExpect(status().isTooManyRequests());

        // 6. SSE Streaming endpoint check
        mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/messages/stream")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "content", "Em sẽ dùng Timeout, Circuit Breaker, Fallback và đo latency p95 bằng Prometheus để bảo vệ hệ thống khi tải tăng đột biến.",
                                "inputChannel", "TYPING"
                        ))))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", containsString("text/event-stream")));

        // 7. Finish session -> Scorecard + questionAnalyses + FR-18B Career Fit (no internal non-public company leaked)
        MvcResult finishRes = mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/finish")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.overallScore").value(greaterThan(0)))
                .andExpect(jsonPath("$.questionAnalyses", hasSize(greaterThan(0))))
                .andExpect(jsonPath("$.careerFit.companyFitHidden").value(false))
                .andExpect(jsonPath("$.careerFit.archetypeFits", hasSize(4)))
                .andExpect(jsonPath("$.careerFit.companyFits[*].companyName", not(hasItem("ApexPay Internal Only"))))
                .andReturn();

        // 7B. FR-19: GET completed session returns full messages + persisted scorecard replay
        mockMvc.perform(get("/api/v1/interviews/sessions/" + sessionId)
                        .header("X-User-Id", USER_A))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.scorecard.overallScore").value(greaterThan(0)))
                .andExpect(jsonPath("$.scorecard.questionAnalyses", hasSize(greaterThan(0))));

        // 7C. FR-18: 1-click sync weak flashcards to progress-service
        mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/flashcards/sync")
                        .header("X-User-Id", USER_A))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.syncedCount").value(greaterThan(0)));

        JsonNode finishJson = objectMapper.readTree(finishRes.getResponse().getContentAsString());
        org.junit.jupiter.api.Assertions.assertTrue(finishJson.path("careerFit").path("levelConfidence").asInt() >= 55);

        // 8. Recruiter cannot read candidate OWNER_ONLY career-fit
        mockMvc.perform(get("/api/v1/users/me/career-fit")
                        .header("X-User-Id", USER_A)
                        .header("X-User-Roles", "ROLE_RECRUITER"))
                .andExpect(status().isForbidden());

        // 9. Owner CAN read accumulated career-fit
        mockMvc.perform(get("/api/v1/users/me/career-fit")
                        .header("X-User-Id", USER_A)
                        .header("X-User-Roles", "ROLE_LEARNER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.evaluatedSessions").value(greaterThan(0)));
    }

    @Test
    void privateInviteSessionHidesCompanySuggestions() throws Exception {
        MvcResult startRes = mockMvc.perform(post("/api/v1/interviews/sessions")
                        .header("X-User-Id", USER_B)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Vòng riêng tư Công ty A",
                                "trackSlug", "2-backend",
                                "targetRole", "Senior Java",
                                "targetLevel", "Senior",
                                "mode", "MIXED_FULL_LOOP",
                                "bankId", "bank-private-fintech",
                                "bankVisibility", "PRIVATE_INVITE",
                                "initialQuestion", "Thiết kế IdempotentLedgerService."
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        String sessionId = objectMapper.readTree(startRes.getResponse().getContentAsString()).get("sessionId").asText();

        mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/finish")
                        .header("X-User-Id", USER_B)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.careerFit.companyFitHidden").value(true))
                .andExpect(jsonPath("$.careerFit.companyFits", hasSize(0)))
                .andExpect(jsonPath("$.careerFit.archetypeFits", hasSize(0)));
    }

    @Test
    void geminiLiveVoiceStatusEndpointRespondsCleanly() throws Exception {
        mockMvc.perform(get("/api/v1/interviews/voice/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeProvider").value("gemini"))
                .andExpect(jsonPath("$.geminiChatModel").value("gemini-2.5-flash"))
                .andExpect(jsonPath("$.geminiLiveModel").value("gemini-2.5-flash-native-audio-latest"))
                .andExpect(jsonPath("$.geminiLiveReady").isBoolean());
    }

    @Test
    void liveTranscriptTurnPersistsAndProducesScorecardWithCareerFit() throws Exception {
        MvcResult startRes = mockMvc.perform(post("/api/v1/interviews/sessions")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Phỏng vấn Live Backend",
                                "trackSlug", "2-backend",
                                "targetRole", "Backend Engineer",
                                "targetLevel", "Middle",
                                "mode", "MIXED_FULL_LOOP",
                                "communicationMode", "VOICE",
                                "interviewLanguage", "vi",
                                "interviewerPersona", "TECH_LEAD_MALE"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        String sessionId = objectMapper.readTree(startRes.getResponse().getContentAsString()).get("sessionId").asText();

        orchestrationService.recordLiveTranscriptTurn(
                sessionId,
                "Em làm Backend Engineer Java 21 với Spring Boot và PostgreSQL khoảng 2 năm.",
                "Rất tốt, vậy em xử lý lỗi N+1 trong JPA như thế nào?"
        );

        mockMvc.perform(post("/api/v1/interviews/sessions/" + sessionId + "/finish")
                        .header("X-User-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.overallScore").isNumber())
                .andExpect(jsonPath("$.careerFit.estimatedLevel").isNotEmpty());
    }
}
