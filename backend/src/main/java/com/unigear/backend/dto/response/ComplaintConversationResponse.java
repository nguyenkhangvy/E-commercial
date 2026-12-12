package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.List;

/** What the Admin sees when opening the chat related to a complaint (read-only). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ComplaintConversationResponse {
    ComplaintResponse complaint;
    Long chatRoomId;                 // null if the customer never chatted with that shop
    List<MessageResponse> messages;
}
