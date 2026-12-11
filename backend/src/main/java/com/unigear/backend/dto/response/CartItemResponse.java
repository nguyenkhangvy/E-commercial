package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CartItemResponse {
    Long variantId;
    Long productId;
    Long storeId;
    String productName;
    String variantName;
    String imageUrl;
    BigDecimal price;
    Integer stock;
    Integer quantity;
    Boolean selected;
    BigDecimal lineTotal;
}
