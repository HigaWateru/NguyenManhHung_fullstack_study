package com.study.fullstack.content.controller;

import com.study.fullstack.common.audit.AdminAuditRecorder;
import com.study.fullstack.common.security.AdminRoleGuard;
import com.study.fullstack.common.security.AdminRoleGuard.AdminActor;
import com.study.fullstack.content.model.AdminContentModels.*;
import com.study.fullstack.content.model.ContentModels.KnowledgeSyncResponse;
import com.study.fullstack.content.service.ContentCatalogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin")
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class AdminContentRestController {

    private final ContentCatalogService catalogService;
    private final AdminAuditRecorder auditRecorder;

    public AdminContentRestController(
            ContentCatalogService catalogService,
            @Autowired(required = false) AdminAuditRecorder auditRecorder
    ) {
        this.catalogService = catalogService;
        this.auditRecorder = auditRecorder;
    }

    @GetMapping("/courses")
    public ResponseEntity<List<AdminCourseDto>> listAdminCourses(HttpServletRequest request) {
        AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(catalogService.listAdminCourses());
    }

    @PostMapping("/courses")
    public ResponseEntity<AdminCourseDto> createCourse(
            @Valid @RequestBody AdminCourseUpsertRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        AdminCourseMutationResult result = catalogService.saveAdminCourse(null, body, true);
        recordAudit(actor, "COURSE_CREATED", "COURSE", result.course().slug(),
                "Tạo khóa ôn tập mới từ Admin Console.", result.beforeSnapshot(), result.afterSnapshot());
        return ResponseEntity.status(HttpStatus.CREATED).body(result.course());
    }

    @PutMapping("/courses/{courseId}")
    public ResponseEntity<AdminCourseDto> updateCourse(
            @PathVariable String courseId,
            @Valid @RequestBody AdminCourseUpsertRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        AdminCourseMutationResult result = catalogService.saveAdminCourse(courseId, body, false);
        recordAudit(actor, "COURSE_UPDATED", "COURSE", result.course().slug(),
                "Cập nhật cấu hình & giáo trình khóa ôn.", result.beforeSnapshot(), result.afterSnapshot());
        return ResponseEntity.ok(result.course());
    }

    @PatchMapping("/courses/{courseId}/publish-status")
    public ResponseEntity<AdminCourseDto> changePublishStatus(
            @PathVariable String courseId,
            @Valid @RequestBody ChangePublishStatusRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        AdminCourseMutationResult result = catalogService.updateCoursePublishStatus(courseId, body.publishStatus());
        String nextStatus = result.course().publishStatus();
        String action = switch (nextStatus) {
            case "PUBLISHED" -> "COURSE_PUBLISHED";
            case "ARCHIVED" -> "COURSE_ARCHIVED";
            default -> "COURSE_DRAFTED";
        };
        recordAudit(actor, action, "COURSE", result.course().slug(),
                "Chuyển trạng thái xuất bản khóa ôn hệ thống sang " + nextStatus + ".",
                result.beforeSnapshot(), result.afterSnapshot());
        return ResponseEntity.ok(result.course());
    }

    @PatchMapping("/courses/{courseId}/review")
    public ResponseEntity<AdminCourseDto> reviewCompanyCourse(
            @PathVariable String courseId,
            @Valid @RequestBody ReviewCompanyCourseRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        AdminCourseMutationResult result = catalogService.reviewCompanyCourse(courseId, body.status(), body.reason());
        String action = "APPROVED".equalsIgnoreCase(result.course().reviewStatus())
                ? "COMPANY_COURSE_APPROVED"
                : "COMPANY_COURSE_REJECTED";
        recordAudit(actor, action, "COURSE", result.course().slug(),
                body.reason().trim(), result.beforeSnapshot(), result.afterSnapshot());
        return ResponseEntity.ok(result.course());
    }

    @GetMapping("/lessons")
    public ResponseEntity<List<AdminLessonDto>> listAdminLessons(HttpServletRequest request) {
        AdminRoleGuard.requireAdmin(request);
        return ResponseEntity.ok(catalogService.listAdminLessons());
    }

    @PostMapping("/lessons")
    public ResponseEntity<AdminLessonDto> createLesson(
            @Valid @RequestBody AdminLessonUpsertRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        AdminLessonMutationResult result = catalogService.saveAdminLesson(null, body, true);
        recordAudit(actor, "LESSON_CREATED_CMS", "LESSON", result.lesson().slug(),
                "Tạo bài học mới trên Cổng Quản trị.",
                result.beforeSnapshot(), result.afterSnapshot());
        return ResponseEntity.status(HttpStatus.CREATED).body(result.lesson());
    }

    @PutMapping("/lessons/{lessonId}")
    public ResponseEntity<AdminLessonDto> updateLesson(
            @PathVariable String lessonId,
            @Valid @RequestBody AdminLessonUpsertRequest body,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        AdminLessonMutationResult result = catalogService.saveAdminLesson(lessonId, body, false);
        recordAudit(actor, "LESSON_UPDATED_CMS", "LESSON", result.lesson().slug(),
                "Lưu nội dung bài học và liên kết khóa ôn trên Cổng Quản trị.",
                result.beforeSnapshot(), result.afterSnapshot());
        return ResponseEntity.ok(result.lesson());
    }

    @PostMapping("/lessons/{lessonId}/reset-from-kb")
    public ResponseEntity<AdminLessonDto> resetLessonFromKb(
            @PathVariable String lessonId,
            HttpServletRequest request
    ) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        AdminLessonMutationResult result = catalogService.resetLessonFromKb(lessonId);
        recordAudit(actor, "LESSON_RESET_TO_KB_SYNC", "LESSON", result.lesson().slug(),
                "Khôi phục nội dung Markdown về bản gốc knowledge-base/ và mở lại KB Sync.",
                result.beforeSnapshot(), result.afterSnapshot());
        return ResponseEntity.ok(result.lesson());
    }

    @PostMapping("/knowledge-sync")
    public ResponseEntity<KnowledgeSyncResponse> triggerKnowledgeSync(HttpServletRequest request) {
        AdminActor actor = AdminRoleGuard.requireAdmin(request);
        KnowledgeSyncResponse result = catalogService.triggerAdminKnowledgeSync();
        int updatedTotal = result.addedCount() + result.updatedCount();
        recordAudit(
                actor,
                "KNOWLEDGE_BASE_SYNC_EXECUTED",
                "KNOWLEDGE_SYNC",
                "knowledge-base/**/*.md",
                "Đồng bộ KB: cập nhật " + updatedTotal + " bài KB_SYNC, bỏ qua " + result.skippedAdminManagedCount() + " bài ADMIN_MANAGED.",
                Map.of(),
                Map.of(
                        "addedCount", result.addedCount(),
                        "updatedCount", result.updatedCount(),
                        "unchangedCount", result.unchangedCount(),
                        "skippedAdminManagedCount", result.skippedAdminManagedCount()
                )
        );
        return ResponseEntity.ok(result);
    }

    private void recordAudit(
            AdminActor actor,
            String action,
            String targetType,
            String targetLabel,
            String reason,
            Map<String, Object> beforeSnapshot,
            Map<String, Object> afterSnapshot
    ) {
        if (auditRecorder != null) {
            auditRecorder.record(
                    actor.actorId(),
                    actor.email(),
                    actor.fullName(),
                    action,
                    targetType,
                    targetLabel,
                    reason,
                    beforeSnapshot,
                    afterSnapshot,
                    actor.ipAddress()
            );
        }
    }
}
