package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.ProductRequest;
import com.unigear.backend.dto.request.ProductUpdateRequest;
import com.unigear.backend.dto.request.VariantRequest;
import com.unigear.backend.dto.request.VariantUpdateRequest;
import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.dto.response.StoreResponse;
import com.unigear.backend.service.SellerProductService;
import com.unigear.backend.service.StoreService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Seller-only endpoints. Every method starts with requireRole(SELLER): 401 if not logged in, 403 if not a seller. */
@RestController
@RequestMapping("/api/v1")
public class SellerProductController {
    private static final String SELLER = "SELLER";
    private final SellerProductService sellerProductService;
    private final StoreService storeService;

    public SellerProductController(SellerProductService sellerProductService, StoreService storeService) {
        this.sellerProductService = sellerProductService;
        this.storeService = storeService;
    }

    // My shop, also while it waits for approval (the public /stores/{id} only shows ACTIVE shops)
    @GetMapping("/stores/me")
    public ResponseEntity<StoreResponse> myStore(HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.ok(storeService.getMine(sellerId));
    }

    // One of my products in any review status (the public /products/{id} only shows APPROVED ones)
    @GetMapping("/stores/me/products/{id}")
    public ResponseEntity<ProductResponse> myProduct(@PathVariable("id") Long id, HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.ok(sellerProductService.getMine(sellerId, id));
    }

    // ---------- Products ----------

    @GetMapping("/stores/me/products")
    public ResponseEntity<List<ProductResponse>> myProducts(HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.ok(sellerProductService.listMine(sellerId));
    }

    @PostMapping("/products")
    public ResponseEntity<ProductResponse> create(@Valid @RequestBody ProductRequest req, HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.status(HttpStatus.CREATED).body(sellerProductService.create(sellerId, req));
    }

    @PutMapping("/products/{id}")
    public ResponseEntity<ProductResponse> update(@PathVariable("id") Long id,
                                                  @Valid @RequestBody ProductUpdateRequest req,
                                                  HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.ok(sellerProductService.update(sellerId, id, req));
    }

    @DeleteMapping("/products/{id}")
    public ResponseEntity<Void> delete(@PathVariable("id") Long id, HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        sellerProductService.delete(sellerId, id);
        return ResponseEntity.noContent().build();
    }

    // ---------- Variants of one product ----------

    @PostMapping("/products/{id}/variants")
    public ResponseEntity<ProductResponse> addVariant(@PathVariable("id") Long id,
                                                      @Valid @RequestBody VariantRequest req,
                                                      HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.status(HttpStatus.CREATED).body(sellerProductService.addVariant(sellerId, id, req));
    }

    @PutMapping("/products/{id}/variants/{variantId}")
    public ResponseEntity<ProductResponse> updateVariant(@PathVariable("id") Long id,
                                                         @PathVariable("variantId") Long variantId,
                                                         @Valid @RequestBody VariantUpdateRequest req,
                                                         HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.ok(sellerProductService.updateVariant(sellerId, id, variantId, req));
    }

    @DeleteMapping("/products/{id}/variants/{variantId}")
    public ResponseEntity<Void> deleteVariant(@PathVariable("id") Long id,
                                              @PathVariable("variantId") Long variantId,
                                              HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        sellerProductService.deleteVariant(sellerId, id, variantId);
        return ResponseEntity.noContent().build();
    }
}
