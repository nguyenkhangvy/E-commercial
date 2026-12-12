package com.unigear.backend.dto.response;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UploadResponse {
    Long fileId;
    String url;           // put this in thumbnailUrl / imageUrl of a product or variant
    String contentType;
    Integer sizeBytes;
    Integer width;
    Integer height;
    LocalDateTime createdAt;
}
