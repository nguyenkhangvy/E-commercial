package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductVariant {
    Long variantId;
    Long productId;
    String name;
    BigDecimal price;
    Integer stock;
    String imageUrl;
    LocalDateTime deletedAt;
}
