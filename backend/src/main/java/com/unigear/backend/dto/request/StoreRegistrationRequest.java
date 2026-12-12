package com.unigear.backend.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

/** A new seller account and its shop in one request (seller sign-up, or an admin creating a seller). */
@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class StoreRegistrationRequest {
    @NotNull(message = "Account is required")
    @Valid
    RegisterRequest account;

    @NotBlank(message = "Shop name is required")
    @Size(max = 150, message = "Shop name must be at most 150 characters")
    String name;

    @NotBlank(message = "Shop phone is required")
    @Pattern(regexp = "^0[0-9]{9}$", message = "Shop phone must be 10 digits and start with 0")
    String phone;

    @NotBlank(message = "Shop address is required")
    @Size(max = 255, message = "Shop address must be at most 255 characters")
    String address;
}
