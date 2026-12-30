package com.study.fullstack.interview.client;

import com.study.fullstack.interview.model.InterviewModels.RagChunkResult;

import java.util.List;

public interface KnowledgeRagClient {
    List<RagChunkResult> searchContext(String query, String trackSlug, int limit);
}
