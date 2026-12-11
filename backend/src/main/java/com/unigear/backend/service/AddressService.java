package com.unigear.backend.service;

import com.unigear.backend.dao.AddressDao;
import com.unigear.backend.dto.request.AddressRequest;
import com.unigear.backend.dto.response.AddressResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Address;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
public class AddressService {
    private final AddressDao addressDao;

    public AddressService(AddressDao addressDao) {
        this.addressDao = addressDao;
    }

    public List<AddressResponse> getMine(Long userId) {
        List<AddressResponse> result = new ArrayList<>();
        for (Address a : addressDao.findByUserId(userId)) {
            result.add(toResponse(a));
        }
        return result;
    }

    // @Transactional: "clear old default" and "insert new default" succeed or fail together
    @Transactional
    public AddressResponse create(Long userId, AddressRequest req) {
        Address a = fromRequest(req);
        a.setUserId(userId);
        boolean first = addressDao.countByUserId(userId) == 0;
        a.setIsDefault(first || Boolean.TRUE.equals(req.getIsDefault()));   // first address is always default
        if (a.getIsDefault()) {
            addressDao.clearDefault(userId);
        }
        a.setAddressId(addressDao.insert(a));
        return toResponse(a);
    }

    @Transactional
    public AddressResponse update(Long userId, Long addressId, AddressRequest req) {
        Address old = requireOwn(userId, addressId);
        Address a = fromRequest(req);
        a.setAddressId(addressId);
        a.setUserId(userId);
        // keep the old default flag unless the request says otherwise
        a.setIsDefault(req.getIsDefault() == null ? old.getIsDefault() : req.getIsDefault());
        if (a.getIsDefault() && !old.getIsDefault()) {
            addressDao.clearDefault(userId);
        }
        addressDao.update(a);
        return toResponse(a);
    }

    @Transactional
    public void delete(Long userId, Long addressId) {
        Address old = requireOwn(userId, addressId);
        addressDao.delete(addressId, userId);
        if (old.getIsDefault()) {
            addressDao.setOldestAsDefault(userId);
        }
    }

    // Not found OR belongs to someone else -> the same 404, so users cannot probe other people's ids
    private Address requireOwn(Long userId, Long addressId) {
        Address a = addressDao.findByIdAndUserId(addressId, userId);
        if (a == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "Address not found");
        }
        return a;
    }

    private Address fromRequest(AddressRequest req) {
        Address a = new Address();
        a.setProvince(req.getProvince().trim());
        a.setDistrict(req.getDistrict().trim());
        a.setWard(req.getWard().trim());
        a.setDetail(req.getDetail().trim());
        return a;
    }

    private AddressResponse toResponse(Address a) {
        AddressResponse r = new AddressResponse();
        r.setAddressId(a.getAddressId());
        r.setProvince(a.getProvince());
        r.setDistrict(a.getDistrict());
        r.setWard(a.getWard());
        r.setDetail(a.getDetail());
        r.setIsDefault(a.getIsDefault());
        return r;
    }
}
