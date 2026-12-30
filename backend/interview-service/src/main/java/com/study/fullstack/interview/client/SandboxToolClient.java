package com.study.fullstack.interview.client;

import com.study.fullstack.interview.model.InterviewModels.SandboxToolRunResult;

import java.util.Map;

public interface SandboxToolClient {
    Map<String, String> readWorkspaceFiles(String sandboxId);

    SandboxToolRunResult executeCodeWithJudge0(
            String sandboxId,
            int languageId,
            String activeFile,
            Map<String, String> files,
            String stdin,
            String expectedOutput
    );
}
