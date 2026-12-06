package com.unigear.backend.dto.response;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class StoreResponse {
    Long storeId;
    String name;
    String phone;
    String storeAddress;
    String logoUrl;
    String status;
}
