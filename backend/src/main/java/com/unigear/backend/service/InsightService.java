package com.unigear.backend.service;

import com.unigear.backend.dao.InsightDao;
import com.unigear.backend.exception.AppException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/** Ratings after delivery, the admin wallet ledger and the audit trail of admin actions. */
@Service
public class InsightService {
    private final InsightDao dao;

    public InsightService(InsightDao dao) {
        this.dao = dao;
    }

    // A customer rates one line of his/her own DELIVERED order, once (the UNIQUE key on order_item_id
    // blocks a second review, even when two requests arrive at the same time)
    public void rate(Long customerId, Long orderItemId, Integer stars, String comment) {
        if (stars == null || stars < 1 || stars > 5) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Stars must be from 1 to 5");
        }
        if (comment != null && comment.length() > 1000) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Comment must be at most 1000 characters");
        }
        Map<String, Object> line = dao.findOrderLine(orderItemId);
        if (line == null || !customerId.equals(((Number) line.get("user_id")).longValue())) {
            throw new AppException(HttpStatus.NOT_FOUND, "Order line not found");
        }
        if (!"DELIVERED".equals(line.get("status"))) {
            throw new AppException(HttpStatus.BAD_REQUEST, "You can rate a product after you have received it");
        }
        try {
            dao.insertReview(orderItemId, stars, comment == null || comment.isBlank() ? null : comment.trim());
        } catch (DuplicateKeyException e) {
            throw new AppException(HttpStatus.CONFLICT, "You have already rated this product");
        }
    }

    public List<Map<String, Object>> reviewsOfProduct(Long productId) {
        return dao.findReviewsOfProduct(productId);
    }

    public List<Map<String, Object>> ratingSummary() {
        return dao.findRatingSummary();
    }

    public List<Map<String, Object>> ledger() {
        return dao.findLedger();
    }

    public List<Map<String, Object>> auditTrail() {
        return dao.findAudit();
    }

    public void audit(Long actorId, String action, String referenceId, String detail) {
        dao.insertAudit(actorId, action, referenceId, detail);
    }
}
