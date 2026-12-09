package com.unigear.backend.controller;

import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.dto.response.StoreResponse;
import com.unigear.backend.service.ProductService;
import com.unigear.backend.service.StoreService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/stores")
public class StoreController {

    private final StoreService storeService;
    private final ProductService productService;

    public StoreController(StoreService storeService, ProductService productService) {
        this.storeService = storeService;
        this.productService = productService;
    }

    @GetMapping
    public ResponseEntity<List<StoreResponse>> search(@RequestParam(name = "name", required = false) String keyword){
        List<StoreResponse> result = storeService.search(keyword);
        return ResponseEntity.status(HttpStatus.OK).body(result);
    }

    @GetMapping("/{id}")
    public ResponseEntity<StoreResponse> getById(@PathVariable("id") Long id){
        StoreResponse result = storeService.getById(id);
        return ResponseEntity.status(HttpStatus.OK).body(result);
    }

    @GetMapping("/{storeId}/products")
    public ResponseEntity<List<ProductResponse>> getProductByStoreId(@PathVariable("storeId")Long storeId){
        List<ProductResponse> result = productService.getByStoreId(storeId);
        return ResponseEntity.status(HttpStatus.OK).body(result);
    }

}
