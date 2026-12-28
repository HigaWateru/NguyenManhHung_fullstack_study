package com.study.fullstack.gateway.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Tiered API Gateway rate-limit configuration protecting Auth, Judge0, LLM Interview,
 * and general REST routes using Redis Lua atomic counters with an in-memory fallback.
 */
@ConfigurationProperties(prefix = "app.rate-limit")
public class GatewayRateLimitProperties {

    private boolean enabled = true;
    private boolean redisEnabled = true;
    private long redisTimeoutMs = 400;

    private int authMaxRequests = 20;
    private int authWindowSeconds = 60;

    private int judge0MaxRequests = 30;
    private int judge0WindowSeconds = 60;

    private int llmMaxRequests = 25;
    private int llmWindowSeconds = 60;

    private int generalMaxRequests = 180;
    private int generalWindowSeconds = 60;

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public boolean isRedisEnabled() {
        return redisEnabled;
    }

    public void setRedisEnabled(boolean redisEnabled) {
        this.redisEnabled = redisEnabled;
    }

    public long getRedisTimeoutMs() {
        return redisTimeoutMs;
    }

    public void setRedisTimeoutMs(long redisTimeoutMs) {
        this.redisTimeoutMs = redisTimeoutMs;
    }

    public int getAuthMaxRequests() {
        return authMaxRequests;
    }

    public void setAuthMaxRequests(int authMaxRequests) {
        this.authMaxRequests = authMaxRequests;
    }

    public int getAuthWindowSeconds() {
        return authWindowSeconds;
    }

    public void setAuthWindowSeconds(int authWindowSeconds) {
        this.authWindowSeconds = authWindowSeconds;
    }

    public int getJudge0MaxRequests() {
        return judge0MaxRequests;
    }

    public void setJudge0MaxRequests(int judge0MaxRequests) {
        this.judge0MaxRequests = judge0MaxRequests;
    }

    public int getJudge0WindowSeconds() {
        return judge0WindowSeconds;
    }

    public void setJudge0WindowSeconds(int judge0WindowSeconds) {
        this.judge0WindowSeconds = judge0WindowSeconds;
    }

    public int getLlmMaxRequests() {
        return llmMaxRequests;
    }

    public void setLlmMaxRequests(int llmMaxRequests) {
        this.llmMaxRequests = llmMaxRequests;
    }

    public int getLlmWindowSeconds() {
        return llmWindowSeconds;
    }

    public void setLlmWindowSeconds(int llmWindowSeconds) {
        this.llmWindowSeconds = llmWindowSeconds;
    }

    public int getGeneralMaxRequests() {
        return generalMaxRequests;
    }

    public void setGeneralMaxRequests(int generalMaxRequests) {
        this.generalMaxRequests = generalMaxRequests;
    }

    public int getGeneralWindowSeconds() {
        return generalWindowSeconds;
    }

    public void setGeneralWindowSeconds(int generalWindowSeconds) {
        this.generalWindowSeconds = generalWindowSeconds;
    }
}
