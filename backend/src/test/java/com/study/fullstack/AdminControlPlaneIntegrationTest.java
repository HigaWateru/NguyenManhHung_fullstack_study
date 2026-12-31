package com.study.fullstack;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "app.auth.rate-limit-redis-enabled=false",
        "app.auth.seed-demo-users=true"
})
@AutoConfigureMockMvc
class AdminControlPlaneIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private record LoginSession(String accessToken, Cookie refreshCookie, String userId) {}

    private LoginSession loginAs(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password,
                                "rememberMe", true
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        return new LoginSession(
                root.get("accessToken").asText(),
                result.getResponse().getCookie("fs_refresh_token"),
                root.get("user").get("id").asText()
        );
    }

    @Test
    void enforcesRbacLastAdminProtectionAuditLogsDualSourceCmsAndPublishVisibility() throws Exception {
        // 1. Anonymous caller gets 401 RFC 7807
        mockMvc.perform(get("/api/v1/admin/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.title").value("Unauthorized"));

        // 2. ROLE_LEARNER and ROLE_RECRUITER get 403 Forbidden across all admin services
        LoginSession learner = loginAs("learner@fullstack.local", "Study@2026");
        LoginSession recruiter = loginAs("hr@vietfin.vn", "Recruiter@2026");

        for (LoginSession nonAdmin : List.of(learner, recruiter)) {
            mockMvc.perform(get("/api/v1/admin/users")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + nonAdmin.accessToken()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/v1/admin/courses")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + nonAdmin.accessToken()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/v1/admin/hiring-profiles")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + nonAdmin.accessToken()))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/v1/admin/audit-logs")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + nonAdmin.accessToken()))
                    .andExpect(status().isForbidden());
        }

        // 3. Admin self-demotion and self-lock are strictly blocked (403)
        LoginSession admin = loginAs("admin@fullstack.local", "Admin@2026");

        mockMvc.perform(patch("/api/v1/admin/users/{userId}/role", admin.userId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "role", "ROLE_LEARNER",
                                "reason", "Thử tự hạ quyền của chính mình"
                        ))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("admin-self-demotion-forbidden"));

        mockMvc.perform(patch("/api/v1/admin/users/{userId}/status", admin.userId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "LOCKED",
                                "reason", "Thử tự khóa chính tài khoản đang dùng"
                        ))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("admin-self-lock-forbidden"));

        // 4. Lock learner -> login returns 423, refresh fails 403/401 -> unlock restores login
        mockMvc.perform(patch("/api/v1/admin/users/{userId}/status", learner.userId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "LOCKED",
                                "reason", "Tạm khóa kiểm tra an toàn tài khoản QA"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LOCKED"))
                .andExpect(jsonPath("$.activeSessions").value(0));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "learner@fullstack.local",
                                "password", "Study@2026"
                        ))))
                .andExpect(status().isLocked());

        assertNotNull(learner.refreshCookie());
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(learner.refreshCookie()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(patch("/api/v1/admin/users/{userId}/status", learner.userId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "ACTIVE",
                                "reason", "Đã xác minh xong, mở khóa lại tài khoản"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        // 5. Force logout revokes all active refresh tokens
        LoginSession learnerAgain = loginAs("learner@fullstack.local", "Study@2026");
        mockMvc.perform(post("/api/v1/admin/users/{userId}/force-logout", learnerAgain.userId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "reason", "Ép đăng xuất sau khi đổi mật khẩu kiểm thử"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeSessions").value(0));

        mockMvc.perform(post("/api/v1/auth/refresh").cookie(learnerAgain.refreshCookie()))
                .andExpect(status().isUnauthorized());

        // 6. Verify pending company & review pending hiring profile
        MvcResult compRes = mockMvc.perform(get("/api/v1/admin/companies")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        String pendingCompanyId = null;
        for (JsonNode c : objectMapper.readTree(compRes.getResponse().getContentAsString(StandardCharsets.UTF_8))) {
            if ("cloudscale.io".equalsIgnoreCase(c.get("domain").asText())) {
                pendingCompanyId = c.get("id").asText();
            }
        }
        assertNotNull(pendingCompanyId, "Expected seeded pending company cloudscale.io");

        mockMvc.perform(patch("/api/v1/admin/companies/{id}/verification", pendingCompanyId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "VERIFIED",
                                "reason", "Đã đối chiếu giấy phép và email miền @cloudscale.io"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"));

        mockMvc.perform(patch("/api/v1/admin/hiring-profiles/hp-cloudscale-fs-pending/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "APPROVED",
                                "reason", "Trọng số 5 trục hợp lệ và phù hợp thị trường Middle"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("APPROVED"))
                .andExpect(jsonPath("$.isPublic").value(true));

        // 7. Course DRAFT is visible in Admin CMS but HIDDEN in learner catalog; PUBLISHED makes it visible
        String draftSlug = "admin-draft-check-course";
        MvcResult createCourseRes = mockMvc.perform(post("/api/v1/admin/courses")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("slug", draftSlug),
                                Map.entry("title", "Khóa Kiểm Thử Bản Nháp Admin"),
                                Map.entry("summary", "Chỉ xuất hiện sau khi xuất bản."),
                                Map.entry("category", "ROLE"),
                                Map.entry("visibility", "CORE"),
                                Map.entry("targetRole", "Backend Engineer"),
                                Map.entry("primaryLanguage", "Java 21"),
                                Map.entry("level", "Middle"),
                                Map.entry("estimatedHours", 8),
                                Map.entry("publishStatus", "DRAFT"),
                                Map.entry("outcomes", List.of("Kiểm chứng ẩn bản nháp khỏi người học")),
                                Map.entry("curriculum", List.of())
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.publishStatus").value("DRAFT"))
                .andReturn();
        String courseId = objectMapper.readTree(createCourseRes.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .get("id").asText();

        String learnerCoursesWhileDraft = mockMvc.perform(get("/api/v1/courses"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertFalse(learnerCoursesWhileDraft.contains(draftSlug), "DRAFT course must be hidden from learner catalog");

        mockMvc.perform(patch("/api/v1/admin/courses/{id}/publish-status", courseId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("publishStatus", "PUBLISHED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publishStatus").value("PUBLISHED"));

        String learnerCoursesAfterPublish = mockMvc.perform(get("/api/v1/courses"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertTrue(learnerCoursesAfterPublish.contains(draftSlug), "PUBLISHED course must appear in learner catalog");

        // 7B. Company course separation: Admin CANNOT create/edit/publish/link lessons to company courses; Admin ONLY approves/rejects
        mockMvc.perform(post("/api/v1/admin/courses")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("slug", "forbidden-admin-company-course"),
                                Map.entry("title", "Khóa DN do Admin cố tạo"),
                                Map.entry("category", "COMPANY"),
                                Map.entry("visibility", "COMPANY_PUBLIC"),
                                Map.entry("level", "Middle"),
                                Map.entry("estimatedHours", 6),
                                Map.entry("publishStatus", "PUBLISHED")
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/v1/admin/courses/course-co-novacommerce/publish-status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("publishStatus", "PUBLISHED"))))
                .andExpect(status().isBadRequest());

        String learnerCoursesBeforeReview = mockMvc.perform(get("/api/v1/courses"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertFalse(learnerCoursesBeforeReview.contains("company-novacommerce-fresher"),
                "PENDING_REVIEW company course must be hidden from learners");

        mockMvc.perform(patch("/api/v1/admin/courses/course-co-novacommerce/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "APPROVED",
                                "reason", "Đã kiểm duyệt nội dung khóa học công khai của NovaCommerce."
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewStatus").value("APPROVED"))
                .andExpect(jsonPath("$.publishStatus").value("PUBLISHED"));

        String learnerCoursesAfterApprove = mockMvc.perform(get("/api/v1/courses"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertTrue(learnerCoursesAfterApprove.contains("company-novacommerce-fresher"),
                "APPROVED COMPANY_PUBLIC course must appear for learners");

        mockMvc.perform(patch("/api/v1/admin/courses/course-co-novacommerce/review")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "REJECTED",
                                "reason", "Yêu cầu doanh nghiệp bổ sung thêm tiêu chí thực hành SQL."
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewStatus").value("REJECTED"))
                .andExpect(jsonPath("$.publishStatus").value("DRAFT"));

        String learnerCoursesAfterReject = mockMvc.perform(get("/api/v1/courses"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertFalse(learnerCoursesAfterReject.contains("company-novacommerce-fresher"),
                "REJECTED company course must be hidden from learners");

        // 8. Dual-source Content Studio + Bidirectional Lesson <-> Course Linking
        MvcResult lessonsRes = mockMvc.perform(get("/api/v1/admin/lessons")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThan(0))))
                .andReturn();
        JsonNode firstLesson = objectMapper.readTree(lessonsRes.getResponse().getContentAsString(StandardCharsets.UTF_8)).get(0);
        String lessonId = firstLesson.get("id").asText();
        String lessonSlug = firstLesson.get("slug").asText();
        String originalMd = firstLesson.get("originalKbMarkdown").asText();
        String editedMd = "# Nội dung Admin CMS Custom\n\nĐã tùy biến trực tiếp trên Cổng Quản trị.";

        mockMvc.perform(put("/api/v1/admin/lessons/{id}", lessonId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("id", lessonId),
                                Map.entry("slug", lessonSlug),
                                Map.entry("trackLabel", firstLesson.get("trackLabel").asText()),
                                Map.entry("title", firstLesson.get("title").asText()),
                                Map.entry("markdownContent", editedMd),
                                Map.entry("originalKbMarkdown", originalMd),
                                Map.entry("videoStatus", "READY"),
                                Map.entry("videoUrl", "https://youtube.com/watch?v=demo123"),
                                Map.entry("exercises", List.of()),
                                Map.entry("quizzes", List.of()),
                                Map.entry("linkedCourseIds", List.of(courseId))
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contentSource").value("ADMIN_MANAGED"))
                .andExpect(jsonPath("$.linkedCourseIds", hasItem(courseId)));

        // Learner immediately sees the updated lesson inside the PUBLISHED course
        mockMvc.perform(get("/api/v1/courses/{slug}", draftSlug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lessons[*].slug", hasItem(lessonSlug)));

        // Create a brand-new lesson linked directly to the course
        String newLessonSlug = "admin-linked-new-lesson";
        MvcResult createLessonRes = mockMvc.perform(post("/api/v1/admin/lessons")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("slug", newLessonSlug),
                                Map.entry("trackLabel", "2-backend"),
                                Map.entry("title", "Bài Đọc Mới Gắn Khóa Ôn"),
                                Map.entry("markdownContent", "# Bài đọc mới\n\nNội dung do Admin biên soạn."),
                                Map.entry("videoStatus", "READY"),
                                Map.entry("videoUrl", "https://www.youtube.com/embed/demo"),
                                Map.entry("exercises", List.of()),
                                Map.entry("quizzes", List.of()),
                                Map.entry("linkedCourseIds", List.of(courseId))
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.linkedCourseIds", hasItem(courseId)))
                .andReturn();
        String newLessonId = objectMapper.readTree(createLessonRes.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .get("id").asText();

        mockMvc.perform(get("/api/v1/courses/{slug}", draftSlug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lessons[*].slug", hasItem(newLessonSlug)));

        mockMvc.perform(get("/api/v1/lessons/{slug}", newLessonSlug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Bài Đọc Mới Gắn Khóa Ôn"))
                .andExpect(jsonPath("$.readingMarkdown").value("# Bài đọc mới\n\nNội dung do Admin biên soạn."));

        // Unlink the new lesson from the course and confirm Learner catalog updates immediately
        mockMvc.perform(put("/api/v1/admin/lessons/{id}", newLessonId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("id", newLessonId),
                                Map.entry("slug", newLessonSlug),
                                Map.entry("trackLabel", "2-backend"),
                                Map.entry("title", "Bài Đọc Đã Gỡ Liên Kết"),
                                Map.entry("markdownContent", "# Đã cập nhật"),
                                Map.entry("videoStatus", "COMING_SOON"),
                                Map.entry("videoUrl", ""),
                                Map.entry("exercises", List.of()),
                                Map.entry("quizzes", List.of()),
                                Map.entry("linkedCourseIds", List.of())
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linkedCourseIds", hasSize(0)));

        String courseDetailAfterUnlink = mockMvc.perform(get("/api/v1/courses/{slug}", draftSlug))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertFalse(courseDetailAfterUnlink.contains(newLessonSlug), "Unlinked lesson must disappear from course syllabus");

        mockMvc.perform(post("/api/v1/admin/knowledge-sync")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skippedAdminManagedCount", greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/v1/lessons/{slug}", lessonSlug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readingMarkdown").value(editedMd));

        if (originalMd != null && !originalMd.isBlank()) {
            mockMvc.perform(post("/api/v1/admin/lessons/{id}/reset-from-kb", lessonId)
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.contentSource").value("KB_SYNC"))
                    .andExpect(jsonPath("$.markdownContent").value(originalMd));
        }

        // Verify append-only audit logs recorded all cross-service mutations
        mockMvc.perform(get("/api/v1/admin/audit-logs")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + admin.accessToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].action", hasItems(
                        "USER_STATUS_RESTRICTED",
                        "USER_UNLOCKED",
                        "USER_REFRESH_TOKENS_REVOKED",
                        "COMPANY_VERIFIED",
                        "HIRING_PROFILE_APPROVED",
                        "COURSE_CREATED",
                        "COURSE_PUBLISHED",
                        "COMPANY_COURSE_APPROVED",
                        "COMPANY_COURSE_REJECTED",
                        "LESSON_CREATED_CMS",
                        "LESSON_UPDATED_CMS",
                        "KNOWLEDGE_BASE_SYNC_EXECUTED"
                )));
    }
}
