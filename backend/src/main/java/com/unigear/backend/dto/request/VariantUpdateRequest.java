package com.unigear.backend.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

/** Body of PUT .../variants/{variantId}: only price, stock and image can change, not the options. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class VariantUpdateRequest {
    @NotNull(message = "Price is required")
    @DecimalMin(value = "0", message = "Price must not be negative")
    @Digits(integer = 13, fraction = 2, message = "Price must have at most 13 digits and 2 decimals")
    BigDecimal price;

    @NotNull(message = "Stock is required")
    @Min(value = 0, message = "Stock must not be negative")
    Integer stock;

    @Size(max = 500, message = "Image URL must be at most 500 characters")
    String imageUrl;
}
