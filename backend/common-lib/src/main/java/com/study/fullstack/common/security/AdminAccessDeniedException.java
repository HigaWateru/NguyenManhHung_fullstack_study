package com.study.fullstack.common.security;

/**
 * Raised when a caller without ROLE_ADMIN attempts to access /api/v1/admin/** endpoints.
 */
public class AdminAccessDeniedException extends RuntimeException {

    public AdminAccessDeniedException(String message) {
        super(message);
    }
}
