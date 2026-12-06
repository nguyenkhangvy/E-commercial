package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ProductResponse {
    Long productId;
    Long storeId;
    Long categoryId;
    String name;
    String description;
    String thumbnailUrl;
    LocalDateTime createdAt;
}
