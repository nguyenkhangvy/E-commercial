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

@Service
public class ProductService {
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

    public ProductResponse getById(Long productId){
        Product product = productDao.findById(productId);
        if(product == null || !"APPROVED".equals(product.getStatus())){
            throw new AppException(HttpStatus.NOT_FOUND, "Product not found");
        }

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
