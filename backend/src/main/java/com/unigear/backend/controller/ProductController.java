    package com.unigear.backend.controller;

    import com.unigear.backend.dto.request.ProductFilter;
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

        // GET /api/v1/products?q=sony&categoryId=1&storeId=2&minPrice=1000000&maxPrice=9000000&inStock=true
        //     &minRating=4&option=Đen&sort=price:asc,name:asc&page=2&size=20  (sort fields: name, price, createdAt, sold, rating)
        // Filters bind into ProductFilter; the body is the page of products, the totals are in X-* headers.
        @GetMapping
        public ResponseEntity<List<ProductResponse>> search(
                ProductFilter filter,
                @RequestParam(name = "page", required = false) Integer page,
                @RequestParam(name = "size", required = false) Integer size,
                @RequestParam(name = "sort", required = false) String sort){
            return service.searchPage(filter, page, size, sort, true).toResponseEntity();
        }

        @GetMapping("/{id}")
        public ResponseEntity<ProductResponse> getById(@PathVariable("id")Long id){
            ProductResponse result = service.getById(id);
            return ResponseEntity.status(HttpStatus.OK).body(result);
        }
    }
