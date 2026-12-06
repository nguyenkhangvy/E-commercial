package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class User {
    Long userId;
    Integer roleId;
    String email;
    String password;
    String fullName;
    String phone;
    String status;
    BigDecimal balance;
}
