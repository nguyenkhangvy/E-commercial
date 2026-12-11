package com.unigear.backend.dto.request;

import jakarta.validation.constraints.Min;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CartItemUpdateRequest {
    // Both optional: send only what you want to change
    @Min(value = 1, message = "Quantity must be at least 1")
    Integer quantity;

    Boolean selected;
}