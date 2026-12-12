package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** One line of the wallet history. amount > 0 = money in, amount < 0 = money out. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class WalletTransactionResponse {
    Long transactionId;
    Long orderId;          // null when the line is not about an order (ADMIN_ADJUST)
    BigDecimal amount;
    String type;           // PAYMENT, INCOME, REFUND, ADMIN_ADJUST, DEPOSIT, WITHDRAW
    LocalDateTime createdAt;
}
