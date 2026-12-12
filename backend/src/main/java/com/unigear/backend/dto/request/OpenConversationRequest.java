package com.unigear.backend.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

/** Customer opens (or reopens) the single conversation with a store. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OpenConversationRequest {
    @NotNull(message = "Store id is required")
    Long storeId;
}
