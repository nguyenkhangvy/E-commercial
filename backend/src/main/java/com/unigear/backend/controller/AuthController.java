package com.unigear.backend.controller;

import com.unigear.backend.dto.request.LoginRequest;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sessions")
public class AuthController {

    private final UserService userService;
    public AuthController(UserService userService){
        this.userService = userService;
    }
    @PostMapping
    public ResponseEntity<UserResponse> login(@RequestBody LoginRequest req){
        UserResponse res = userService.login(req);
        return ResponseEntity.ok(res);
    }
}
