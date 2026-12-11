package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.CartItemRequest;
import com.unigear.backend.dto.request.CartItemUpdateRequest;
import com.unigear.backend.dto.response.CartItemResponse;
import com.unigear.backend.dto.response.CartResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.service.CartService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/cart/items")
public class CartController {
    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    //View my cart
    @GetMapping
    public ResponseEntity<CartResponse> getCart(HttpSession session){
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        return ResponseEntity.status(HttpStatus.OK).body(cartService.getCart(userId));
    }

    @PostMapping
    public ResponseEntity<CartItemResponse> addItem(@Valid @RequestBody CartItemRequest req
            , HttpSession session){
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        CartItemResponse result = cartService.addItem(userId, req);
        return ResponseEntity.status(HttpStatus.OK).body(result);
    }

    // Change quantity / selected of one item
    @PatchMapping("/{variantId}")
    public ResponseEntity<CartItemResponse> updateItem(@PathVariable("variantId") Long variantId,
                                                       @Valid @RequestBody CartItemUpdateRequest req,
                                                       HttpSession session) {
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        return ResponseEntity.status(HttpStatus.OK).body(cartService.updateItem(userId, variantId, req));
    }

    // Remove one item from my cart
    @DeleteMapping("/{variantId}")
    public ResponseEntity<Void> removeItem(@PathVariable("variantId") Long variantId,
                                           HttpSession session) {
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        cartService.removeItem(userId, variantId);
        return ResponseEntity.noContent().build();
    }
}
