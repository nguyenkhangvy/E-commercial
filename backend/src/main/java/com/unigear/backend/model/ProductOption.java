package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

/** One option group of a product, e.g. "Màu sắc" or "Phiên bản" (table product_options). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductOption {
    Long optionId;
    Long productId;
    String name;
    Integer sortOrder;
}
