package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ComplaintResponse {
    Long complaintId;
    Long customerId;
    String customerName;
    Long storeId;
    String storeName;
    Long orderId;
    String reason;
    String status;
    String adminNote;
    LocalDateTime createdAt;
    LocalDateTime resolvedAt;
}
