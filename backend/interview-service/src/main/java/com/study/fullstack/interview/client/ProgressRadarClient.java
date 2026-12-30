package com.study.fullstack.interview.client;

import java.util.Map;
import java.util.UUID;

public interface ProgressRadarClient {
    Map<String, Integer> fetchTrackMastery(UUID userId);

    void createWeakFlashcard(UUID userId, String lessonSlug, String frontQuestion, String backAnswer);
}
