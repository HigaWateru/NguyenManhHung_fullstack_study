package com.study.fullstack.common.exception;

public class ResourceNotFoundException extends RuntimeException {
    private final String resourceName;
    private final String identifier;

    public ResourceNotFoundException(String resourceName, String identifier) {
        super("%s không tồn tại với định danh: %s".formatted(resourceName, identifier));
        this.resourceName = resourceName;
        this.identifier = identifier;
    }

    public String getResourceName() {
        return resourceName;
    }

    public String getIdentifier() {
        return identifier;
    }
}

