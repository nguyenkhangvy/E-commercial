package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CartItem {
    Long userId;
    Long variantId;
    Integer quantity;
    Boolean isSelected;
}
