package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.CategoryRequest;
import com.unigear.backend.dto.request.OrderFilter;
import com.unigear.backend.dto.request.ProductFilter;
import com.unigear.backend.dto.request.UserFilter;
import com.unigear.backend.dto.request.StatusRequest;
import com.unigear.backend.dto.response.CategoryResponse;
import com.unigear.backend.dto.response.OrderResponse;
import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.dto.response.StoreResponse;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.service.CategoryService;
import com.unigear.backend.service.OrderService;
import com.unigear.backend.service.ProductService;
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
    private final ProductService productService;
    private final OrderService orderService;

    public AdminController(CategoryService categoryService, StoreService storeService, UserService userService,
                           ProductService productService, OrderService orderService) {
        this.categoryService = categoryService;
        this.storeService = storeService;
        this.userService = userService;
        this.productService = productService;
        this.orderService = orderService;
    }

    // ---------- Orders (follow every order of the marketplace) ----------

    // Same filters as GET /orders, plus ?storeId= and ?userId= to look at one shop or one customer
    @GetMapping("/admin/orders")
    public ResponseEntity<List<OrderResponse>> listOrders(OrderFilter filter,
                                                          @RequestParam(name = "page", required = false) Integer page,
                                                          @RequestParam(name = "size", required = false) Integer size,
                                                          @RequestParam(name = "sort", required = false) String sort,
                                                          HttpSession session) {
        Long adminId = AuthHelper.requireRole(session, ADMIN);
        return orderService.search(adminId, ADMIN, true, filter, page, size, sort).toResponseEntity();
    }

    // ---------- Products (review) ----------

    // Same filters, sort and paging as GET /products, plus ?status=PENDING|APPROVED|REJECTED|HIDDEN
    @GetMapping("/admin/products")
    public ResponseEntity<List<ProductResponse>> listProducts(ProductFilter filter,
                                                              @RequestParam(name = "page", required = false) Integer page,
                                                              @RequestParam(name = "size", required = false) Integer size,
                                                              @RequestParam(name = "sort", required = false) String sort,
                                                              HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return productService.searchPage(filter, page, size, sort, false).toResponseEntity();
    }

    // Detail of any product, also PENDING ones (the public /products/{id} only shows APPROVED products)
    @GetMapping("/admin/products/{id}")
    public ResponseEntity<ProductResponse> getProduct(@PathVariable("id") Long id, HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(productService.getByIdAnyStatus(id));
    }

    // Body {"status": "APPROVED"} or REJECTED / HIDDEN
    @PatchMapping("/admin/products/{id}")
    public ResponseEntity<ProductResponse> changeProductStatus(@PathVariable("id") Long id,
                                                               @Valid @RequestBody StatusRequest req, HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(productService.changeStatus(id, req.getStatus()));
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

    // ?q=&role=SELLER&status=ACTIVE&minBalance=&maxBalance=&sort=balance:desc&page=1&size=20
    @GetMapping("/admin/users")
    public ResponseEntity<List<UserResponse>> listUsers(UserFilter filter,
                                                        @RequestParam(name = "page", required = false) Integer page,
                                                        @RequestParam(name = "size", required = false) Integer size,
                                                        @RequestParam(name = "sort", required = false) String sort,
                                                        HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return userService.adminSearch(filter, page, size, sort).toResponseEntity();
    }

    @PatchMapping("/admin/users/{id}")
    public ResponseEntity<UserResponse> changeUserStatus(@PathVariable("id") Long id,
                                                         @Valid @RequestBody StatusRequest req, HttpSession session) {
        Long adminId = AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(userService.changeStatus(adminId, id, req.getStatus()));
    }
}
