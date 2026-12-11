package com.study.fullstack.media.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/v1/media")
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")
public class MediaRestController {

    private final Map<String, VideoAssetDto> videosByLesson = new ConcurrentHashMap<>();

    @GetMapping("/lessons/{lessonSlug}/video")
    public ResponseEntity<VideoAssetDto> getLessonVideo(@PathVariable String lessonSlug) {
        VideoAssetDto video = videosByLesson.getOrDefault(
                lessonSlug,
                new VideoAssetDto(
                        lessonSlug,
                        "COMING_SOON",
                        null,
                        "supabase-storage://course-videos/" + lessonSlug + "/master.m3u8",
                        "Chưa có nguồn video. Bạn có thể gắn link YouTube/HLS hoặc tải lên Supabase Storage bucket `course-videos`.",
                        Instant.now()
                )
        );
        return ResponseEntity.ok(video);
    }

    @PutMapping("/lessons/{lessonSlug}/video")
    public ResponseEntity<VideoAssetDto> attachVideoSource(
            @PathVariable String lessonSlug,
            @RequestBody AttachVideoRequest request
    ) {
        VideoAssetDto updated = new VideoAssetDto(
                lessonSlug,
                (request.streamUrl() != null && !request.streamUrl().isBlank()) ? "READY" : "COMING_SOON",
                request.streamUrl(),
                "supabase-storage://course-videos/" + lessonSlug,
                "Đã liên kết nguồn video thành công.",
                Instant.now()
        );
        videosByLesson.put(lessonSlug, updated);
        return ResponseEntity.ok(updated);
    }

    public record AttachVideoRequest(String streamUrl, String provider) {}

    public record VideoAssetDto(
            String lessonSlug,
            String status,
            String streamUrl,
            String storageBucketPath,
            String note,
            Instant updatedAt
    ) {}
}

