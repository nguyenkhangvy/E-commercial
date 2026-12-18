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
    Long orderItemId;     // used to rate this line after delivery
    Long variantId;
    Long productId;
    String productName;
    String variantName;
    String imageUrl;
    BigDecimal price;
    Integer quantity;
    BigDecimal lineTotal;
    Integer rating;       // stars the customer gave this line, null = not rated yet
}
