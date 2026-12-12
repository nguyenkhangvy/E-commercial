package com.unigear.backend.dto.request;

import com.unigear.backend.exception.AppException;
import lombok.Getter;
import org.springframework.http.HttpStatus;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * page / size / sort from the query string, already checked.
 * page starts at 1, size is 10, 20, 50 or 100, sort looks like "price:asc,name:desc".
 */
@Getter
public class PageQuery {
    public static final List<Integer> SIZES = List.of(10, 20, 50, 100);
    private static final int DEFAULT_SIZE = 20;

    private final int page;
    private final int size;
    private final List<String[]> sortOrders;   // each item: {field, "asc" or "desc"}

    private PageQuery(int page, int size, List<String[]> sortOrders) {
        this.page = page;
        this.size = size;
        this.sortOrders = sortOrders;
    }

    /** sortable = the field names this list allows; anything else is a 400, so user text never reaches SQL. */
    public static PageQuery of(Integer page, Integer size, String sort, Set<String> sortable) {
        int p = page == null ? 1 : page;
        int s = size == null ? DEFAULT_SIZE : size;
        if (p < 1) {
            throw new AppException(HttpStatus.BAD_REQUEST, "page must be 1 or more");
        }
        if (!SIZES.contains(s)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "size must be one of " + SIZES);
        }
        List<String[]> orders = new ArrayList<>();
        if (sort != null && !sort.isBlank()) {
            for (String part : sort.split(",")) {
                String[] fieldAndDir = part.trim().split(":");
                String field = fieldAndDir[0].trim();
                String dir = fieldAndDir.length > 1 ? fieldAndDir[1].trim().toLowerCase() : "asc";
                if (!sortable.contains(field)) {
                    throw new AppException(HttpStatus.BAD_REQUEST,
                            "Cannot sort by '" + field + "'. Allowed: " + sortable);
                }
                if (!dir.equals("asc") && !dir.equals("desc")) {
                    throw new AppException(HttpStatus.BAD_REQUEST, "Sort direction must be asc or desc");
                }
                orders.add(new String[]{field, dir});
            }
        }
        return new PageQuery(p, s, orders);
    }

    public int offset() {
        return (page - 1) * size;
    }

    /**
     * ORDER BY built only from the column map (a whitelist), e.g. {"price" -> "min_price"}.
     * The tie-breaker (a unique column) keeps the order stable, so no row shows up on two pages.
     */
    public String orderBy(Map<String, String> columns, String defaultOrder, String tieBreaker) {
        if (sortOrders.isEmpty()) {
            return " order by " + defaultOrder;
        }
        StringBuilder sql = new StringBuilder(" order by ");
        for (String[] order : sortOrders) {
            sql.append(columns.get(order[0])).append(' ').append(order[1]).append(", ");
        }
        return sql.append(tieBreaker).toString();
    }
}
