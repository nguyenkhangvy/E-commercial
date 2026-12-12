package com.unigear.backend.dto.request;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import org.springframework.format.annotation.DateTimeFormat;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Query-string filters of the order lists, e.g. ?status=DELIVERED&from=2026-12-01&to=2026-12-31&minTotal=1000000 */
@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class OrderFilter {
    String status;        // PENDING, CONFIRMED, SHIPPING, DELIVERED or CANCELLED
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    LocalDate from;       // created on or after this day
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    LocalDate to;         // created on or before this day
    BigDecimal minTotal;  // order total = items + shipping fee
    BigDecimal maxTotal;
    String q;             // recipient name, phone, or the order id
    Long storeId;         // customer: orders from one shop; admin: one shop (a seller always gets his/her own shop)
    Long userId;          // admin only: orders of one customer
}
