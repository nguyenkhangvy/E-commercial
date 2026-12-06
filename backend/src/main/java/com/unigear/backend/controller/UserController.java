package com.unigear.backend.controller;

import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.dto.request.RegisterRequest;
import com.unigear.backend.service.UserService;
import jakarta.validation.Valid;
import lombok.val;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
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

}
