package com.study.fullstack.common.dto;

import java.util.List;

/**
 * Chuẩn hóa phản hồi phân trang cho các RESTful API.
 */
public record ApiPageResponse<T>(
        List<T> items,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean hasNext
) {
}

