package com.unigear.backend.dto.request;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

/** Query-string filters of the admin user list, e.g. ?q=nguyen&role=SELLER&status=ACTIVE&minBalance=1000000 */
@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UserFilter {
    String q;               // searches email, full name and phone
    String role;            // ADMIN, SELLER or CUSTOMER
    String status;          // ACTIVE or DISABLED
    BigDecimal minBalance;
    BigDecimal maxBalance;
}
