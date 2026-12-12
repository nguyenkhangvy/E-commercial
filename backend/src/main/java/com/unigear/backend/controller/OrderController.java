package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.OrderFilter;
import com.unigear.backend.dto.request.OrderRequest;
import com.unigear.backend.dto.request.StatusRequest;
import com.unigear.backend.dto.response.OrderResponse;
import com.unigear.backend.service.MailService;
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
    private final MailService mailService;

    public OrderController(OrderService orderService, MailService mailService) {
        this.mailService = mailService;
        this.orderService = orderService;
    }

    // Checkout the selected cart items, paid with the wallet -> 201 with one order per store
    @PostMapping
    public ResponseEntity<List<OrderResponse>> placeOrder(@Valid @RequestBody OrderRequest req,
                                                          HttpSession session) {
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        List<OrderResponse> orders = orderService.placeOrder(userId, req);
        for (OrderResponse o : orders) {
            mailService.orderPlaced(userId, o.getOrderId());   // after the transaction committed
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(orders);
    }

    // Customer: my orders. Seller: orders of my store.
    // ?status=&from=2026-12-01&to=2026-12-31&minTotal=&maxTotal=&q=&storeId=&sort=total:desc&page=1&size=20
    @GetMapping
    public ResponseEntity<List<OrderResponse>> getMyOrders(OrderFilter filter,
                                                           @RequestParam(name = "page", required = false) Integer page,
                                                           @RequestParam(name = "size", required = false) Integer size,
                                                           @RequestParam(name = "sort", required = false) String sort,
                                                           HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        String role = AuthHelper.requireRoleCode(session);
        return orderService.search(userId, role, false, filter, page, size, sort).toResponseEntity();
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
