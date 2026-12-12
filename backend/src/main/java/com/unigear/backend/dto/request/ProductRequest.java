package com.unigear.backend.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.List;

/** Body of POST /api/v1/products: product information + option groups + variants, all in one request. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductRequest {
    @NotNull(message = "Category is required")
    Long categoryId;

    @NotBlank(message = "Product name is required")
    @Size(max = 200, message = "Product name must be at most 200 characters")
    String name;

    @Size(max = 5000, message = "Description must be at most 5000 characters")
    String description;

    @Size(max = 500, message = "Thumbnail URL must be at most 500 characters")
    String thumbnailUrl;

    // Optional: a simple product (e.g. a mouse pad) has no option groups
    @Valid
    @Size(max = 3, message = "A product can have at most 3 option groups")
    List<ProductOptionRequest> options;

    @NotEmpty(message = "A product needs at least one variant")
    @Valid
    List<VariantRequest> variants;
}
