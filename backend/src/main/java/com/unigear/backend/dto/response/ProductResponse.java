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
    String status;         // PENDING, APPROVED, REJECTED, HIDDEN (useful on the seller screen)
    LocalDateTime createdAt;
    String categoryName;
    BigDecimal minPrice;
    List<ProductVariantResponse> variants;
    // option groups to render the selector rows, e.g. Phiên bản: [256GB, 512GB], Màu sắc: [Đen, Bạc]
    List<ProductOptionResponse> options;
}
