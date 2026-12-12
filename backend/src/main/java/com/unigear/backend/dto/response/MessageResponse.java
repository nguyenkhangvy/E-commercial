package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class MessageResponse {
    Long messageId;
    String senderSide;      // CUSTOMER or STORE
    Boolean mine;           // true if the current user sent it (right-aligned bubble)
    String content;
    LocalDateTime sentAt;
    Boolean read;
    String clientMessageId;
}
