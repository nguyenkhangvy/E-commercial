package com.unigear.backend.dto.request;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

/** Query-string filters of the product list, e.g. ?q=sony&minPrice=1000000&inStock=true&option=Đen */
@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductFilter {
    String q;             // searches product name, description, category name and store name
    String productName;   // older name of q, still accepted
    Long categoryId;
    Long storeId;
    BigDecimal minPrice;  // the product has at least one variant priced inside [minPrice, maxPrice]
    BigDecimal maxPrice;
    Boolean inStock;      // true: some variant has stock; false: every variant is sold out
    Integer minRating;    // average review stars at least this (1-5)
    String option;        // an option value such as "Đen" or "256GB"
    String status;        // admin list only; the public list is always APPROVED

    /** q, or productName for older clients, trimmed; null when empty. */
    public String keyword() {
        String text = q != null && !q.isBlank() ? q : productName;
        return text == null || text.isBlank() ? null : text.trim();
    }
}
