package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.CategoryRequest;
import com.unigear.backend.dto.request.StatusRequest;
import com.unigear.backend.dto.response.CategoryResponse;
import com.unigear.backend.dto.response.StoreResponse;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.service.CategoryService;
import com.unigear.backend.service.StoreService;
import com.unigear.backend.service.UserService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Admin-only endpoints. Every method starts with requireRole(ADMIN): 401 if not logged in, 403 if not admin. */
@RestController
@RequestMapping("/api/v1")
public class AdminController {
    private static final String ADMIN = "ADMIN";
    private final CategoryService categoryService;
    private final StoreService storeService;
    private final UserService userService;

    public AdminController(CategoryService categoryService, StoreService storeService, UserService userService) {
        this.categoryService = categoryService;
        this.storeService = storeService;
        this.userService = userService;
    }

    // ---------- Categories ----------

    @PostMapping("/categories")
    public ResponseEntity<CategoryResponse> createCategory(@Valid @RequestBody CategoryRequest req, HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryService.create(req.getName()));
    }

    @PutMapping("/categories/{id}")
    public ResponseEntity<CategoryResponse> updateCategory(@PathVariable("id") Long id,
                                                           @Valid @RequestBody CategoryRequest req, HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(categoryService.update(id, req.getName()));
    }

    @DeleteMapping("/categories/{id}")
    public ResponseEntity<Void> deleteCategory(@PathVariable("id") Long id, HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        categoryService.delete(id);
        return ResponseEntity.noContent().build();
    }

    // ---------- Stores ----------

    @GetMapping("/admin/stores")
    public ResponseEntity<List<StoreResponse>> listStores(@RequestParam(name = "status", required = false) String status,
                                                          HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(storeService.adminList(status));
    }

    @PatchMapping("/admin/stores/{id}")
    public ResponseEntity<StoreResponse> changeStoreStatus(@PathVariable("id") Long id,
                                                           @Valid @RequestBody StatusRequest req, HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(storeService.changeStatus(id, req.getStatus()));
    }

    // ---------- Users ----------

    @GetMapping("/admin/users")
    public ResponseEntity<List<UserResponse>> listUsers(HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(userService.adminList());
    }

    @PatchMapping("/admin/users/{id}")
    public ResponseEntity<UserResponse> changeUserStatus(@PathVariable("id") Long id,
                                                         @Valid @RequestBody StatusRequest req, HttpSession session) {
        Long adminId = AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(userService.changeStatus(adminId, id, req.getStatus()));
    }
}
