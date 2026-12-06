package com.unigear.backend.service;

import com.unigear.backend.dao.StoreDao;
import com.unigear.backend.dto.response.StoreResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Store;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class StoreService {
    private final StoreDao storeDao;

    public StoreService(StoreDao storeDao) {
        this.storeDao = storeDao;
    }

    public StoreResponse getById(Long storeId){
        Store store = storeDao.findById(storeId);
        if(store == null || !"ACTIVE".equals(store.getStatus())){
            throw new AppException(HttpStatus.NOT_FOUND,"Store not found");
        }
        return toResponse(store);
    }

    public List<StoreResponse> search(String keyword){
        if(keyword != null){
            keyword = keyword.trim();
        }
        return toListResponse(storeDao.search(keyword));
    }

    public StoreResponse getByOwnerId(Long ownerId){
        Store store = storeDao.findByOwnerId(ownerId);
        if(store == null || !"ACTIVE".equals(store.getStatus())){
            throw new AppException(HttpStatus.NOT_FOUND, "Store not found");
        }
        return toResponse(store);
    }

    public List<StoreResponse> getByStatus(String status){
        List<Store> storeList = storeDao.findByStatus(status);
        return toListResponse(storeList);
    }

    public StoreResponse toResponse(Store s){
        StoreResponse r = new StoreResponse();
        r.setStoreId(s.getStoreId());
        r.setName(s.getName());
        r.setPhone(s.getPhone());
        r.setStoreAddress(s.getStoreAddress());
        r.setLogoUrl(s.getLogoUrl());
        r.setStatus(s.getStatus());
        return r;
    }

    public List<StoreResponse> toListResponse(List<Store> stores){
        List<StoreResponse> storeList = new ArrayList<>();
        for(Store store : stores){
            storeList.add(toResponse(store));
        }
        return storeList;
    }
}
