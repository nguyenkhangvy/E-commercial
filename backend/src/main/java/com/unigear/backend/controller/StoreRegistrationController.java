package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.RegisterRequest;
import com.unigear.backend.dto.request.StoreProfileRequest;
import com.unigear.backend.dto.request.StoreRegistrationRequest;
import com.unigear.backend.dto.response.StoreResponse;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.service.StoreService;
import com.unigear.backend.service.UserService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Seller sign-up, shop profile, and admin account creation. */
@RestController
@RequestMapping("/api/v1")
public class StoreRegistrationController {
    private final StoreService storeService;
    private final UserService userService;

    public StoreRegistrationController(StoreService storeService, UserService userService) {
        this.storeService = storeService;
        this.userService = userService;
    }

    // Guest opens a shop: SELLER account + PENDING shop -> 201; the admin approves it later
    @PostMapping("/stores/register")
    public ResponseEntity<StoreResponse> register(@Valid @RequestBody StoreRegistrationRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(storeService.registerSeller(req, "PENDING", userService));
    }

    @PutMapping("/stores/me")
    public ResponseEntity<StoreResponse> updateMine(@Valid @RequestBody StoreProfileRequest req, HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, "SELLER");
        return ResponseEntity.ok(storeService.updateMine(sellerId, req));
    }

    // Admin creates a customer account
    @PostMapping("/admin/users")
    public ResponseEntity<UserResponse> createCustomer(@Valid @RequestBody RegisterRequest req, HttpSession session) {
        AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.register(req, "CUSTOMER"));
    }

    // Admin creates a seller with an ACTIVE shop (already approved)
    @PostMapping("/admin/sellers")
    public ResponseEntity<StoreResponse> createSeller(@Valid @RequestBody StoreRegistrationRequest req, HttpSession session) {
        AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.status(HttpStatus.CREATED).body(storeService.registerSeller(req, "ACTIVE", userService));
    }
}
