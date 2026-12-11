    package com.unigear.backend.controller;

    import com.unigear.backend.dto.response.ProductResponse;
    import com.unigear.backend.service.ProductService;
    import org.springframework.http.HttpStatus;
    import org.springframework.http.ResponseEntity;
    import org.springframework.web.bind.annotation.*;

    import java.util.List;

    @RestController
    @RequestMapping("/api/v1/products")
    public class ProductController {

        private final ProductService service;

        public ProductController(ProductService service) {
            this.service = service;
        }

        @GetMapping
        public ResponseEntity<List<ProductResponse>> search(
                @RequestParam(name = "productName", required = false) String keyword,
                @RequestParam(name = "categoryId", required = false)Long categoryId){
            List<ProductResponse> result = service.search(keyword, categoryId);
            return ResponseEntity.status(HttpStatus.OK).body(result);
        }

        @GetMapping("/{id}")
        public ResponseEntity<ProductResponse> getById(@PathVariable("id")Long id){
            ProductResponse result = service.getById(id);
            return ResponseEntity.status(HttpStatus.OK).body(result);
        }
    }
