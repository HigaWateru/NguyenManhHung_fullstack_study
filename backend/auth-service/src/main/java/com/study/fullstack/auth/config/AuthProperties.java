package com.study.fullstack.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.auth")
public class AuthProperties {

    private String issuer = "fullstack-study-auth";
    private long accessTokenTtlSeconds = 900;
    private long refreshTokenTtlDays = 7;
    private long rememberMeTtlDays = 30;
    private String cookieName = "fs_refresh_token";
    private boolean cookieSecure = false;
    private String frontendCallbackUrl = "http://localhost:5173/auth/oauth2/callback";
    private String rsaPrivateKeyPath = "";
    private String rsaPublicKeyPath = "";
    private boolean seedDemoUsers = true;
    private int maxFailedAttempts = 5;
    private long lockDurationMinutes = 15;
    private boolean rateLimitEnabled = true;
    private boolean rateLimitRedisEnabled = true;
    private int loginRateLimitMaxRequests = 10;
    private long loginRateLimitWindowSeconds = 60;
    private int registerRateLimitMaxRequests = 10;
    private long registerRateLimitWindowSeconds = 60;

    public String getIssuer() {
        return issuer;
    }

    public void setIssuer(String issuer) {
        this.issuer = issuer;
    }

    public long getAccessTokenTtlSeconds() {
        return accessTokenTtlSeconds;
    }

    public void setAccessTokenTtlSeconds(long accessTokenTtlSeconds) {
        this.accessTokenTtlSeconds = accessTokenTtlSeconds;
    }

    public long getRefreshTokenTtlDays() {
        return refreshTokenTtlDays;
    }

    public void setRefreshTokenTtlDays(long refreshTokenTtlDays) {
        this.refreshTokenTtlDays = refreshTokenTtlDays;
    }

    public long getRememberMeTtlDays() {
        return rememberMeTtlDays;
    }

    public void setRememberMeTtlDays(long rememberMeTtlDays) {
        this.rememberMeTtlDays = rememberMeTtlDays;
    }

    public String getCookieName() {
        return cookieName;
    }

    public void setCookieName(String cookieName) {
        this.cookieName = cookieName;
    }

    public boolean isCookieSecure() {
        return cookieSecure;
    }

    public void setCookieSecure(boolean cookieSecure) {
        this.cookieSecure = cookieSecure;
    }

    public String getFrontendCallbackUrl() {
        return frontendCallbackUrl;
    }

    public void setFrontendCallbackUrl(String frontendCallbackUrl) {
        this.frontendCallbackUrl = frontendCallbackUrl;
    }

    public String getRsaPrivateKeyPath() {
        return rsaPrivateKeyPath;
    }

    public void setRsaPrivateKeyPath(String rsaPrivateKeyPath) {
        this.rsaPrivateKeyPath = rsaPrivateKeyPath;
    }

    public String getRsaPublicKeyPath() {
        return rsaPublicKeyPath;
    }

    public void setRsaPublicKeyPath(String rsaPublicKeyPath) {
        this.rsaPublicKeyPath = rsaPublicKeyPath;
    }

    public boolean isSeedDemoUsers() {
        return seedDemoUsers;
    }

    public void setSeedDemoUsers(boolean seedDemoUsers) {
        this.seedDemoUsers = seedDemoUsers;
    }

    public int getMaxFailedAttempts() {
        return maxFailedAttempts;
    }

    public void setMaxFailedAttempts(int maxFailedAttempts) {
        this.maxFailedAttempts = maxFailedAttempts;
    }

    public long getLockDurationMinutes() {
        return lockDurationMinutes;
    }

    public void setLockDurationMinutes(long lockDurationMinutes) {
        this.lockDurationMinutes = lockDurationMinutes;
    }

    public boolean isRateLimitEnabled() {
        return rateLimitEnabled;
    }

    public void setRateLimitEnabled(boolean rateLimitEnabled) {
        this.rateLimitEnabled = rateLimitEnabled;
    }

    public boolean isRateLimitRedisEnabled() {
        return rateLimitRedisEnabled;
    }

    public void setRateLimitRedisEnabled(boolean rateLimitRedisEnabled) {
        this.rateLimitRedisEnabled = rateLimitRedisEnabled;
    }

    public int getLoginRateLimitMaxRequests() {
        return loginRateLimitMaxRequests;
    }

    public void setLoginRateLimitMaxRequests(int loginRateLimitMaxRequests) {
        this.loginRateLimitMaxRequests = loginRateLimitMaxRequests;
    }

    public long getLoginRateLimitWindowSeconds() {
        return loginRateLimitWindowSeconds;
    }

    public void setLoginRateLimitWindowSeconds(long loginRateLimitWindowSeconds) {
        this.loginRateLimitWindowSeconds = loginRateLimitWindowSeconds;
    }

    public int getRegisterRateLimitMaxRequests() {
        return registerRateLimitMaxRequests;
    }

    public void setRegisterRateLimitMaxRequests(int registerRateLimitMaxRequests) {
        this.registerRateLimitMaxRequests = registerRateLimitMaxRequests;
    }

    public long getRegisterRateLimitWindowSeconds() {
        return registerRateLimitWindowSeconds;
    }

    public void setRegisterRateLimitWindowSeconds(long registerRateLimitWindowSeconds) {
        this.registerRateLimitWindowSeconds = registerRateLimitWindowSeconds;
    }
}
