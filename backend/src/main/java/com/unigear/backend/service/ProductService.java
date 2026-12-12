package com.unigear.backend.service;

import com.unigear.backend.dao.CategoryDao;
import com.unigear.backend.dao.ProductDao;
import com.unigear.backend.dao.ProductOptionDao;
import com.unigear.backend.dao.ProductVariantDao;
import com.unigear.backend.dao.StoreDao;
import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.dto.response.ProductVariantResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Category;
import com.unigear.backend.model.Product;
import com.unigear.backend.model.ProductVariant;
import com.unigear.backend.model.Store;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class ProductService {
    private static final Set<String> PRODUCT_STATUSES = Set.of("PENDING", "APPROVED", "REJECTED", "HIDDEN");
    // Admin review of products: which status may follow which (same table style as StoreService)
    private static final Map<String, Set<String>> PRODUCT_TRANSITIONS = Map.of(
            "PENDING", Set.of("APPROVED", "REJECTED"),
            "APPROVED", Set.of("HIDDEN"),        // hide a product that breaks the rules
            "HIDDEN", Set.of("APPROVED"));       // show it again
    // REJECTED has no admin move: the seller edits the product and it goes back to PENDING

    private final ProductDao productDao;
    private final StoreDao storeDao;
    private final ProductVariantDao variantDao;
    private final CategoryDao categoryDao;
    private final ProductOptionDao optionDao;

    public ProductService(ProductDao productDao, StoreDao storeDao,
                          ProductVariantDao variantDao, CategoryDao categoryDao,
                          ProductOptionDao optionDao) {
        this.productDao = productDao;
        this.storeDao = storeDao;
        this.variantDao = variantDao;
        this.categoryDao = categoryDao;
        this.optionDao = optionDao;
    }

    // Public detail: only APPROVED products
    public ProductResponse getById(Long productId){
        Product product = productDao.findById(productId);
        if(product == null || !"APPROVED".equals(product.getStatus())){
            throw new AppException(HttpStatus.NOT_FOUND, "Product not found");
        }
        return toDetailResponse(product);
    }

    // Detail in any review status (PENDING, REJECTED...), for the product's seller and for the admin.
    // It does not hide unapproved products, so callers must check who is asking first.
    public ProductResponse getByIdAnyStatus(Long productId) {
        Product product = productDao.findById(productId);
        if (product == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "Product not found");
        }
        return toDetailResponse(product);
    }

    // Admin list for the review screen, e.g. ?status=PENDING. No status = every product that is not deleted.
    public List<ProductResponse> adminList(String status) {
        String filter = null;
        if (status != null && !status.isBlank()) {
            filter = status.trim().toUpperCase();
            if (!PRODUCT_STATUSES.contains(filter)) {
                throw new AppException(HttpStatus.BAD_REQUEST, "Unknown product status: " + status);
            }
        }
        return toListResponse(productDao.findAllForAdmin(filter));
    }

    // Admin approves, rejects, hides or shows a product
    public ProductResponse changeStatus(Long productId, String newStatus) {
        Product product = productDao.findById(productId);
        if (product == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "Product not found");
        }
        String from = product.getStatus();
        String target = newStatus.trim().toUpperCase();
        if (!PRODUCT_TRANSITIONS.getOrDefault(from, Set.of()).contains(target)) {
            throw new AppException(HttpStatus.BAD_REQUEST,
                    "Cannot change product status from " + from + " to " + target);
        }
        // "where status = from" inside the UPDATE: if another admin changed it a moment ago, 0 rows change
        if (productDao.updateStatus(productId, from, target) == 0) {
            throw new AppException(HttpStatus.CONFLICT, "Product status has just changed, please reload");
        }
        return getByIdAnyStatus(productId);
    }

    private ProductResponse toDetailResponse(Product product) {
        Long productId = product.getProductId();
        ProductResponse res = toResponse(product);
        Map<Long, Map<String, String>> chosen = optionDao.findVariantOptions(productId);
        List<ProductVariantResponse> variantResponses = new ArrayList<>();
        for(ProductVariant v : variantDao.findByProductId(productId)){
            ProductVariantResponse vr = toVariantResponse(v);
            vr.setOptions(chosen.getOrDefault(v.getVariantId(), Map.of()));
            variantResponses.add(vr);
        }

        res.setVariants(variantResponses);
        res.setOptions(optionDao.findOptions(productId));
        return res;
    }

    public List<ProductResponse> search(String keyword, Long categoryId){
        if(keyword != null){
            keyword = keyword.trim();
        }

        if(categoryId != null &&  categoryDao.findById(categoryId) == null){
            throw new AppException(HttpStatus.NOT_FOUND, "Category not found");
        }
        return toListResponse(productDao.search(keyword, categoryId));
    }

    public List<ProductResponse> getByStoreId(Long storeId){
        Store store = storeDao.findById(storeId);
        if(store == null || !"ACTIVE".equals(store.getStatus())){
            throw new AppException(HttpStatus.NOT_FOUND, "Store not found");
        }
        return toListResponse(productDao.findByStoreId(storeId));
    }

    public ProductResponse toResponse(Product p){
        ProductResponse r = new ProductResponse();
        r.setProductId(p.getProductId());
        r.setCategoryId(p.getCategoryId());
        r.setStoreId(p.getStoreId());
        r.setName(p.getName());
        r.setDescription(p.getDescription());
        r.setThumbnailUrl(p.getThumbnailUrl());
        r.setStatus(p.getStatus());
        r.setCreatedAt(p.getCreatedAt());

        r.setMinPrice(variantDao.findMinPrice(p.getProductId()));

        Category category = categoryDao.findById(p.getCategoryId());
        if(category != null ){
            r.setCategoryName(category.getName());
        }
        return r;
    }

    public ProductVariantResponse toVariantResponse(ProductVariant p){
      ProductVariantResponse pv = new ProductVariantResponse();
      pv.setVariantId(p.getVariantId());
      pv.setName(p.getName());
      pv.setStock(p.getStock());
      pv.setPrice(p.getPrice());
      pv.setImageUrl(p.getImageUrl());
      return pv;
    }

    public List<ProductResponse> toListResponse(List<Product> products){
        List<ProductResponse> responseList = new ArrayList<>();
        for(Product product : products){
            responseList.add(toResponse(product));
        }
        return responseList;
    }




}
