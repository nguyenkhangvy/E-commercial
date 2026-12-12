package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OrderResponse {
    Long orderId;
    Long storeId;
    String storeName;
    String status;
    String paymentMethod;
    String recipientName;
    String phone;
    String address;
    String cancelReason;
    LocalDateTime createdAt;
    List<OrderItemResponse> items;
    BigDecimal subtotal;       // sum of lineTotal
    BigDecimal shippingFee;
    BigDecimal totalAmount;    // subtotal + shippingFee
}