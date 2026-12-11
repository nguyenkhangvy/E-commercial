package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.AddressRequest;
import com.unigear.backend.dto.response.AddressResponse;
import com.unigear.backend.service.AddressService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Addresses of the logged-in user. The user id always comes from the session, never from the request. */
@RestController
@RequestMapping("/api/v1/addresses")
public class AddressController {
    private final AddressService addressService;

    public AddressController(AddressService addressService) {
        this.addressService = addressService;
    }

    @GetMapping
    public ResponseEntity<List<AddressResponse>> getMine(HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        return ResponseEntity.ok(addressService.getMine(userId));
    }

    @PostMapping
    public ResponseEntity<AddressResponse> create(@Valid @RequestBody AddressRequest req, HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        return ResponseEntity.status(HttpStatus.CREATED).body(addressService.create(userId, req));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AddressResponse> update(@PathVariable("id") Long id,
                                                  @Valid @RequestBody AddressRequest req, HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        return ResponseEntity.ok(addressService.update(userId, id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable("id") Long id, HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        addressService.delete(userId, id);
        return ResponseEntity.noContent().build();
    }
}
