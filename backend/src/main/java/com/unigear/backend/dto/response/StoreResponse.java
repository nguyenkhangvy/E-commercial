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
    // Only for the admin and the shop's own seller; null in the public list
    Long ownerId;
    String reviewReason;    // why the admin sent the shop back or locked it (SUSPENDED shops)
}
