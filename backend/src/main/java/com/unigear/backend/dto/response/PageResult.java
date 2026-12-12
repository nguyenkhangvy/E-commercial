package com.unigear.backend.dto.response;

import org.springframework.http.ResponseEntity;

import java.util.List;

/**
 * One page of a list. The body stays a plain JSON array (old clients keep working); the numbers for
 * "Showing 21-40 of 156" travel in headers: X-Total-Count, X-Page, X-Page-Size, X-Total-Pages, X-Result-Range.
 */
public record PageResult<T>(List<T> items, long totalItems, int page, int size) {

    public ResponseEntity<List<T>> toResponseEntity() {
        long totalPages = (totalItems + size - 1) / size;
        long from = items.isEmpty() ? 0 : (long) (page - 1) * size + 1;
        long to = items.isEmpty() ? 0 : from + items.size() - 1;
        return ResponseEntity.ok()
                .header("X-Total-Count", String.valueOf(totalItems))
                .header("X-Page", String.valueOf(page))
                .header("X-Page-Size", String.valueOf(size))
                .header("X-Total-Pages", String.valueOf(totalPages))
                .header("X-Result-Range", from + "-" + to)
                .body(items);
    }
}
