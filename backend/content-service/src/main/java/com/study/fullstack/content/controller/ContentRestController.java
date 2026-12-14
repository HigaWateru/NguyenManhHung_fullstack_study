package com.study.fullstack.content.controller;

import com.study.fullstack.content.model.ContentModels.*;
import com.study.fullstack.content.service.ContentCatalogService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.context.config.annotation.RefreshScope;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * REST Controller cho Content Service.
 * Sử dụng @RefreshScope (theo Knowledge Base/2-Backend/Spring-Boot-Microservices.md)
 * để cho phép nạp lại cấu hình động từ Spring Cloud Config Server qua POST /actuator/refresh.
 */
@RestController
@RequestMapping("/api/v1")
@RefreshScope
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class ContentRestController {

    private final ContentCatalogService catalogService;

    @Value("${study.platform.announcement:Knowledge Base Ready}")
    private String announcement;

    public ContentRestController(ContentCatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping("/config-info")
    public ResponseEntity<Map<String, Object>> getDynamicConfigInfo() {
        return ResponseEntity.ok(Map.of(
                "service", "content-service",
                "announcement", announcement,
                "refreshScopeEnabled", true
        ));
    }

    @GetMapping("/tracks")
    public ResponseEntity<List<TrackDto>> getTracks() {
        return ResponseEntity.ok(catalogService.getAllTracks());
    }

    @GetMapping("/courses")
    public ResponseEntity<List<CourseSummaryDto>> getCourses(
            @RequestParam(required = false) String trackSlug,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String company,
            @RequestParam(required = false) String q,
            @RequestParam(required = false, defaultValue = "false") boolean includeTrackCourses
    ) {
        return ResponseEntity.ok(
                catalogService.getCourses(trackSlug, category, role, language, level, company, q, includeTrackCourses)
        );
    }

    @GetMapping("/courses/{courseSlug}")
    public ResponseEntity<CourseDetailDto> getCourseBySlug(@PathVariable String courseSlug) {
        return ResponseEntity.ok(catalogService.getCourseBySlug(courseSlug));
    }

    @GetMapping("/lessons/{lessonSlug}")
    public ResponseEntity<LessonDetailDto> getLessonBySlug(@PathVariable String lessonSlug) {
        return ResponseEntity.ok(catalogService.getLessonBySlug(lessonSlug));
    }

    @GetMapping("/lessons/{lessonSlug}/exercises")
    public ResponseEntity<List<LessonExerciseDto>> getExercisesByLesson(@PathVariable String lessonSlug) {
        return ResponseEntity.ok(catalogService.getExercisesByLessonSlug(lessonSlug));
    }

    @PostMapping("/knowledge-sync")
    public ResponseEntity<KnowledgeSyncResponse> syncKnowledgeBase(
            @RequestBody(required = false) KnowledgeSyncRequest request
    ) {
        return ResponseEntity.ok(catalogService.syncFromKnowledgeBase(request));
    }
}
