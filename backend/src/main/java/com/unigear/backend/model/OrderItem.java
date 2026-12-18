package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OrderItem {
    Long orderItemId;
    Long orderId;
    Long variantId;
    Integer quantity;
    String productName;     // snapshot at checkout: renaming the product later does not touch old orders
    String variantName;     // snapshot at checkout, e.g. "256GB - Den"
    BigDecimal unitPrice;   // snapshot at checkout: later price changes do not touch old orders
    Integer rating;         // 1-5 stars from the reviews table, null = not rated yet
}