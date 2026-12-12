package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Order {
    Long orderId;
    Long userId;
    Long storeId;
    String status;
    String paymentMethod;
    BigDecimal shippingFee;
    String recipientName;
    String phone;
    String address;
    String cancelReason;
    LocalDateTime createdAt;
}