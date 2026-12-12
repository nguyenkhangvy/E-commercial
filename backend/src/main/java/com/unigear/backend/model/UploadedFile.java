package com.unigear.backend.model;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

/** One uploaded image: who uploaded it and the random name it has on disk. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UploadedFile {
    Long fileId;
    Long ownerId;
    String fileName;      // e.g. 3f2c9b1e-....png (never the name the user sent)
    String contentType;   // image/jpeg or image/png, read from the file's own bytes
    Integer sizeBytes;
    Integer width;
    Integer height;
    LocalDateTime createdAt;
}
