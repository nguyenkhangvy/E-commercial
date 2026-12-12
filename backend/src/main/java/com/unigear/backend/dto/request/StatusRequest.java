package com.unigear.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

/** Body of PATCH requests that change a status, e.g. {"status":"ACTIVE"}. reason is only used when cancelling. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class StatusRequest {
    @NotBlank(message = "Status is required")
    String status;

    // Optional, used when cancelling
    @Size(max = 500, message = "Reason must be at most 500 characters")
    String reason;
}
