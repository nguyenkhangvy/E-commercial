package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Address {
    Long addressId;
    Long userId;
    String province;
    String district;
    String ward;
    String detail;
    Boolean isDefault;
}
