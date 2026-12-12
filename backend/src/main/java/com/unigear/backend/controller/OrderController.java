package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.OrderRequest;
import com.unigear.backend.dto.request.StatusRequest;
import com.unigear.backend.dto.response.OrderResponse;
import com.unigear.backend.service.OrderService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {
    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    // Checkout the selected cart items, paid with the wallet -> 201 with one order per store
    @PostMapping
    public ResponseEntity<List<OrderResponse>> placeOrder(@Valid @RequestBody OrderRequest req,
                                                          HttpSession session) {
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.placeOrder(userId, req));
    }

    // Customer: my orders. Seller: orders of my store
    @GetMapping
    public ResponseEntity<List<OrderResponse>> getMyOrders(HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        String role = AuthHelper.requireRoleCode(session);
        return ResponseEntity.ok(orderService.getMyOrders(userId, role));
    }

    @GetMapping("/{orderId}")
    public ResponseEntity<OrderResponse> getById(@PathVariable("orderId") Long orderId, HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        String role = AuthHelper.requireRoleCode(session);
        return ResponseEntity.ok(orderService.getById(userId, role, orderId));
    }

    // Change status (cancel, confirm, ship, deliver)
    @PatchMapping("/{orderId}")
    public ResponseEntity<OrderResponse> updateStatus(@PathVariable("orderId") Long orderId,
                                                      @Valid @RequestBody StatusRequest req,
                                                      HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        String role = AuthHelper.requireRoleCode(session);
        return ResponseEntity.ok(orderService.updateStatus(userId, role, orderId, req));
    }
}
