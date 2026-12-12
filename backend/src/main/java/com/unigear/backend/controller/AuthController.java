package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.LoginRequest;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/sessions")
public class AuthController {

    private final UserService userService;
    public AuthController(UserService userService){
        this.userService = userService;
    }

    @PostMapping
    public ResponseEntity<UserResponse> login(@Valid @RequestBody LoginRequest req,
                                              HttpServletRequest request){
        UserResponse result = userService.login(req);

        HttpSession session = request.getSession();
        request.changeSessionId();

        session.setAttribute(AuthHelper.SESSION_USER_ID, result.getUserId());
        session.setAttribute(AuthHelper.SESSION_ROLE, result.getRoleCode());
        return ResponseEntity.ok(result);
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(HttpSession session){
        Long userId = AuthHelper.requireUserId(session);
        return ResponseEntity.status(HttpStatus.OK).body(userService.getById(userId));
    }

    // Who is logged in, without an error when nobody is: 200 with the user, or 200 with an empty body.
    // The web UI calls this on every page load, so a guest visit does not log a 401 in the browser console.
    @GetMapping("/current")
    public ResponseEntity<UserResponse> current(HttpSession session) {
        Object userId = session.getAttribute(AuthHelper.SESSION_USER_ID);
        if (userId == null) {
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.ok(userService.getById((Long) userId));
    }

    @DeleteMapping
    public ResponseEntity<Void> logout(HttpSession session){
        session.invalidate();
        return ResponseEntity.noContent().build();
    }
}
