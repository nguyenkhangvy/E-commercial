package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.ChangePasswordRequest;
import com.unigear.backend.dto.request.RegisterRequest;
import com.unigear.backend.dto.request.UpdateProfileRequest;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.service.UserService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserService userService;
    public UserController(UserService userService) {
        this.userService = userService;
    }
    @PostMapping
    public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest req){
        UserResponse result = userService.register(req);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    // ---------- Profile of the logged-in user (id from the session) ----------

    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        return ResponseEntity.ok(userService.getById(userId));
    }

    @PatchMapping("/me")
    public ResponseEntity<UserResponse> updateMe(@Valid @RequestBody UpdateProfileRequest req, HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        return ResponseEntity.ok(userService.updateProfile(userId, req));
    }

    @PatchMapping("/me/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest req, HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        userService.changePassword(userId, req);
        return ResponseEntity.noContent().build();
    }
}
