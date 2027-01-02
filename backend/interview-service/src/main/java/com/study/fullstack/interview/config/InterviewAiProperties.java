package com.study.fullstack.interview.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.ai")
public class InterviewAiProperties {

    private String provider = "gemini";
    private String geminiApiKey = "";
    private String geminiChatModel = "gemini-2.5-flash";
    private String geminiLiveModel = "gemini-2.5-flash-native-audio-latest";
    private String geminiLiveVoiceFemale = "Aoede";
    private String geminiLiveVoiceMale = "Charon";
    private String geminiEmbeddingModel = "text-embedding-004";
    private String openaiApiKey = "";
    private String openaiChatModel = "gpt-4o-mini";
    private int maxTokensPerSession = 30_000;
    private int maxToolSteps = 5;

    public String getProvider() {
        return provider;
    }

    public void setProvider(String provider) {
        this.provider = provider;
    }

    public String getGeminiEmbeddingModel() {
        return geminiEmbeddingModel;
    }

    public void setGeminiEmbeddingModel(String geminiEmbeddingModel) {
        this.geminiEmbeddingModel = geminiEmbeddingModel;
    }

    public String getOpenaiApiKey() {
        return openaiApiKey;
    }

    public void setOpenaiApiKey(String openaiApiKey) {
        this.openaiApiKey = openaiApiKey;
    }

    public String getOpenaiChatModel() {
        return openaiChatModel;
    }

    public void setOpenaiChatModel(String openaiChatModel) {
        this.openaiChatModel = openaiChatModel;
    }

    public String getGeminiApiKey() {
        return geminiApiKey;
    }

    public void setGeminiApiKey(String geminiApiKey) {
        this.geminiApiKey = geminiApiKey;
    }

    public String getGeminiChatModel() {
        return geminiChatModel;
    }

    public void setGeminiChatModel(String geminiChatModel) {
        this.geminiChatModel = geminiChatModel;
    }

    public String getGeminiLiveModel() {
        return geminiLiveModel;
    }

    public void setGeminiLiveModel(String geminiLiveModel) {
        this.geminiLiveModel = geminiLiveModel;
    }

    public String getGeminiLiveVoiceFemale() {
        return geminiLiveVoiceFemale;
    }

    public void setGeminiLiveVoiceFemale(String geminiLiveVoiceFemale) {
        this.geminiLiveVoiceFemale = geminiLiveVoiceFemale;
    }

    public String getGeminiLiveVoiceMale() {
        return geminiLiveVoiceMale;
    }

    public void setGeminiLiveVoiceMale(String geminiLiveVoiceMale) {
        this.geminiLiveVoiceMale = geminiLiveVoiceMale;
    }

    public int getMaxTokensPerSession() {
        return Math.min(30_000, Math.max(1_000, maxTokensPerSession));
    }

    public void setMaxTokensPerSession(int maxTokensPerSession) {
        this.maxTokensPerSession = maxTokensPerSession;
    }

    public int getMaxToolSteps() {
        return Math.min(5, Math.max(1, maxToolSteps));
    }

    public void setMaxToolSteps(int maxToolSteps) {
        this.maxToolSteps = maxToolSteps;
    }

    public boolean hasUsableOpenAiKey() {
        return openaiApiKey != null
                && !openaiApiKey.isBlank()
                && !openaiApiKey.startsWith("sk-proj-your-")
                && !openaiApiKey.startsWith("your-")
                && !openaiApiKey.startsWith("placeholder");
    }

    public boolean hasUsableGeminiKey() {
        return geminiApiKey != null
                && !geminiApiKey.isBlank()
                && !geminiApiKey.startsWith("your-")
                && !geminiApiKey.startsWith("placeholder");
    }
}
