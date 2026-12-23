package com.study.fullstack.auth.exception;

import org.springframework.http.HttpStatus;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

public class AuthProblemException extends RuntimeException {

    private final HttpStatus status;
    private final String errorCode;
    private final String title;
    private final Long retryAfterSeconds;
    private final Map<String, Object> extraProperties;

    public AuthProblemException(HttpStatus status, String errorCode, String title, String detail) {
        this(status, errorCode, title, detail, null, Collections.emptyMap());
    }

    public AuthProblemException(
            HttpStatus status,
            String errorCode,
            String title,
            String detail,
            Long retryAfterSeconds,
            Map<String, Object> extraProperties
    ) {
        super(detail);
        this.status = status;
        this.errorCode = errorCode;
        this.title = title;
        this.retryAfterSeconds = retryAfterSeconds;
        this.extraProperties = extraProperties == null || extraProperties.isEmpty()
                ? Collections.emptyMap()
                : Collections.unmodifiableMap(new LinkedHashMap<>(extraProperties));
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public String getTitle() {
        return title;
    }

    public Long getRetryAfterSeconds() {
        return retryAfterSeconds;
    }

    public Map<String, Object> getExtraProperties() {
        return extraProperties;
    }
}
