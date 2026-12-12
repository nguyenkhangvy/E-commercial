package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

/** One row of the conversation list (left column). "partner" = the other side for the current user. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ConversationResponse {
    Long chatRoomId;
    Long storeId;
    Long customerId;
    String partnerName;
    String partnerAvatar;
    String lastMessage;
    LocalDateTime lastSentAt;
    Integer unreadCount;
}
