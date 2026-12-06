package com.unigear.backend.model;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Store {
    Long storeId;
    Long ownerId;
    String name;
    String phone;
    String storeAddress;
    String logoUrl;
    String status;

}
