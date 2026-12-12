package com.unigear.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.List;

/** One option group sent when creating a product, e.g. {"name":"Màu sắc","values":["Đen","Trắng"]}. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductOptionRequest {
    @NotBlank(message = "Option name is required")
    @Size(max = 50, message = "Option name must be at most 50 characters")
    String name;

    @NotEmpty(message = "Each option needs at least one value")
    List<String> values;
}
