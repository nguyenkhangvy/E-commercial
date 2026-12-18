package com.unigear.backend.service;

import com.unigear.backend.dto.request.StoreProfileRequest;
import com.unigear.backend.dto.request.StoreRegistrationRequest;
import com.unigear.backend.dto.response.UserResponse;
import org.springframework.transaction.annotation.Transactional;

import com.unigear.backend.dao.InsightDao;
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
    private final InsightDao insightDao;

    public StoreService(StoreDao storeDao, InsightDao insightDao) {
        this.storeDao = storeDao;
        this.insightDao = insightDao;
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
        return toReviewResponse(store);
    }

    // For the admin and the shop's own seller: also the owner and why the shop was sent back or locked.
    // The reason is the detail of the newest STORE_SUSPENDED row of the audit trail, so it is stored only once.
    // Rows written before reasons existed hold the shop name there, which is not a reason.
    private StoreResponse toReviewResponse(Store s) {
        StoreResponse r = toResponse(s);
        r.setOwnerId(s.getOwnerId());
        if ("SUSPENDED".equals(s.getStatus())) {
            String reason = insightDao.findLastDetail("STORE_SUSPENDED", "STORE-" + s.getStoreId());
            r.setReviewReason(s.getName().equals(reason) ? null : reason);
        }
        return r;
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
        List<Store> stores = status == null || status.isBlank()
                ? storeDao.findAll() : storeDao.findByStatus(status.trim().toUpperCase());
        List<StoreResponse> result = new ArrayList<>();
        for (Store store : stores) {
            result.add(toReviewResponse(store));
        }
        return result;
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

    // Seller edits the profile of his/her own shop. A shop the admin sent back or locked (SUSPENDED) goes back to the
    // review queue (PENDING), like a rejected product; it still cannot sell until the admin approves it.
    public StoreResponse updateMine(Long ownerId, StoreProfileRequest req) {
        Store store = storeDao.findByOwnerId(ownerId);
        if (store == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "You do not have a store yet");
        }
        storeDao.updateProfile(store.getStoreId(), req.getName().trim(), req.getPhone(), req.getAddress().trim());
        if ("SUSPENDED".equals(store.getStatus())) {
            storeDao.updateStatus(store.getStoreId(), "PENDING");
        }
        return toReviewResponse(storeDao.findById(store.getStoreId()));
    }

    public boolean hasStore(Long ownerId) {
        return storeDao.findByOwnerId(ownerId) != null;
    }
}
