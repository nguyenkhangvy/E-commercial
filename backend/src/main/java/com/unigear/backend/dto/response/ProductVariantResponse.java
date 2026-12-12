package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.util.Map;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductVariantResponse {
    Long variantId;
    String name;
    BigDecimal price;
    Integer stock;
    String imageUrl;
    // option name -> value, e.g. {"Phiên bản":"256GB","Màu sắc":"Đen"}; empty for single-version products
    Map<String, String> options;
}
