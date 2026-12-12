package com.unigear.backend.dto.request;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

/** Body of the admin wallet adjustment, e.g. {"amount": 500000} adds money, {"amount": -200000} takes money. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class WalletAdjustRequest {
    @NotNull(message = "Amount is required")
    @Digits(integer = 13, fraction = 2, message = "Amount must have at most 13 digits and 2 decimals")
    BigDecimal amount;
}
