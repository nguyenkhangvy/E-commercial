package com.unigear.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AddressRequest {
    @NotBlank(message = "Province is required")
    @Size(max = 100)
    String province;

    @NotBlank(message = "District is required")
    @Size(max = 100)
    String district;

    @NotBlank(message = "Ward is required")
    @Size(max = 100)
    String ward;

    @NotBlank(message = "Address detail is required")
    @Size(max = 255)
    String detail;

    Boolean isDefault;
}
