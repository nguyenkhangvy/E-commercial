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
public class WalletTransaction {
    Long transactionId;
    Long userId;
    Long orderId;          // null for ADMIN_ADJUST / DEPOSIT / WITHDRAW
    BigDecimal amount;     // negative = money out (PAYMENT), positive = money in (REFUND, INCOME)
    String type;           // PAYMENT, INCOME, REFUND, ADMIN_ADJUST, DEPOSIT, WITHDRAW
    LocalDateTime createdAt;
}
