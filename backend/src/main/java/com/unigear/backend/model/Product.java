package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Product {
     Long productId;
     Long storeId;
     Long categoryId;
     String name;
     String description;
     String thumbnailUrl;
     String status;
     LocalDateTime createdAt;
     LocalDateTime deletedAt;
}