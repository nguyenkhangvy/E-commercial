package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductResponse {
    Long productId;
    Long storeId;
    Long categoryId;
    String name;
    String description;
    String thumbnailUrl;
    LocalDateTime createdAt;
    String categoryName;
    BigDecimal minPrice;
    List<ProductVariantResponse> variants;
}
