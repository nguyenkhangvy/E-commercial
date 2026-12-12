package com.unigear.backend.service;

import com.unigear.backend.dto.request.StoreProfileRequest;
import com.unigear.backend.dto.request.StoreRegistrationRequest;
import com.unigear.backend.dto.response.UserResponse;
import org.springframework.transaction.annotation.Transactional;

import com.unigear.backend.dao.StoreDao;
import com.unigear.backend.dto.response.StoreResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Store;
import java.util.Map;
import java.util.Set;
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

    // The seller's own shop in any status (PENDING / SUSPENDED too), for the seller workspace
    public StoreResponse getMine(Long ownerId) {
        Store store = storeDao.findByOwnerId(ownerId);
        if (store == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "You do not have a store yet");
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

    // Admin: all stores, or only one status (e.g. PENDING = waiting for approval)
    public List<StoreResponse> adminList(String status) {
        if (status == null || status.isBlank()) {
            return toListResponse(storeDao.findAll());
        }
        return getByStatus(status.trim().toUpperCase());
    }

    // Allowed: PENDING -> ACTIVE (approve), ACTIVE -> SUSPENDED (lock), SUSPENDED -> ACTIVE (unlock)
    private static final Map<String, Set<String>> STORE_TRANSITIONS = Map.of(
            "PENDING", Set.of("ACTIVE", "SUSPENDED"),     // approve, or send back for more information
            "ACTIVE", Set.of("SUSPENDED"),
            "SUSPENDED", Set.of("ACTIVE"));

    public StoreResponse changeStatus(Long storeId, String newStatus) {
        Store store = storeDao.findById(storeId);
        if (store == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "Store not found");
        }
        String target = newStatus.trim().toUpperCase();
        if (!STORE_TRANSITIONS.getOrDefault(store.getStatus(), Set.of()).contains(target)) {
            throw new AppException(HttpStatus.BAD_REQUEST,
                    "Cannot change store status from " + store.getStatus() + " to " + target);
        }
        storeDao.updateStatus(storeId, target);
        store.setStatus(target);
        return toResponse(store);
    }

    // Seller sign-up (status PENDING, waits for the admin) or admin creating a seller (status ACTIVE).
    // One transaction: if the shop cannot be saved, the account is not created either.
    @Transactional
    public StoreResponse registerSeller(StoreRegistrationRequest req, String status, UserService userService) {
        UserResponse seller = userService.register(req.getAccount(), "SELLER");
        storeDao.insert(seller.getUserId(), req.getName().trim(), req.getPhone(), req.getAddress().trim(), status);
        return toResponse(storeDao.findByOwnerId(seller.getUserId()));
    }

    // Seller edits the profile of his/her own shop
    public StoreResponse updateMine(Long ownerId, StoreProfileRequest req) {
        Store store = storeDao.findByOwnerId(ownerId);
        if (store == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "You do not have a store yet");
        }
        storeDao.updateProfile(store.getStoreId(), req.getName().trim(), req.getPhone(), req.getAddress().trim());
        return toResponse(storeDao.findById(store.getStoreId()));
    }

    public boolean hasStore(Long ownerId) {
        return storeDao.findByOwnerId(ownerId) != null;
    }
}
