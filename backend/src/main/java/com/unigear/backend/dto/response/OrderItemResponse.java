package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OrderItemResponse {
    Long variantId;
    Long productId;
    String productName;
    String variantName;
    String imageUrl;
    BigDecimal price;
    Integer quantity;
    BigDecimal lineTotal;
}
