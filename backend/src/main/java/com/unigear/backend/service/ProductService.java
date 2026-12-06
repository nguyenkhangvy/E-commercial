package com.unigear.backend.service;

import com.unigear.backend.dao.ProductDao;
import com.unigear.backend.dao.StoreDao;
import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Product;
import com.unigear.backend.model.Store;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class ProductService {
    private final ProductDao productDao;
    private final StoreDao storeDao;

    public ProductService(ProductDao productDao, StoreDao storeDao) {
        this.productDao = productDao;
        this.storeDao = storeDao;
    }

    public ProductResponse getById(Long productId){
        Product product = productDao.findById(productId);
        if(product == null){
            throw new AppException(HttpStatus.NOT_FOUND, "Product not found");
        }
        return toResponse(product);
    }

    public List<ProductResponse> search(String keyword, Long categoryId){
        if(keyword != null){
            keyword = keyword.trim();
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
        r.setCreatedAt(p.getCreatedAt());
        return r;
    }

    public List<ProductResponse> toListResponse(List<Product> products){
        List<ProductResponse> responseList = new ArrayList<>();
        for(Product product : products){
            responseList.add(toResponse(product));
        }
        return responseList;
    }




}
