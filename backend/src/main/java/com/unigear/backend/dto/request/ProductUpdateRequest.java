package com.unigear.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

/** Body of PUT /api/v1/products/{id}: only the product information. Variants have their own API. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductUpdateRequest {
    @NotNull(message = "Category is required")
    Long categoryId;

    @NotBlank(message = "Product name is required")
    @Size(max = 200, message = "Product name must be at most 200 characters")
    String name;

    @Size(max = 5000, message = "Description must be at most 5000 characters")
    String description;

    @Size(max = 500, message = "Thumbnail URL must be at most 500 characters")
    String thumbnailUrl;
}
