package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ChatViewLogResponse {
    Long viewId;
    String adminName;
    Long chatRoomId;
    LocalDateTime viewedAt;
}
