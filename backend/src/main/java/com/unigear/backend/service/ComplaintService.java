package com.unigear.backend.service;

import com.unigear.backend.dao.ChatDao;
import com.unigear.backend.dao.ComplaintDao;
import com.unigear.backend.dao.StoreDao;
import com.unigear.backend.dto.request.ComplaintRequest;
import com.unigear.backend.dto.request.ResolveComplaintRequest;
import com.unigear.backend.dto.response.ChatViewLogResponse;
import com.unigear.backend.dto.response.ComplaintConversationResponse;
import com.unigear.backend.dto.response.ComplaintResponse;
import com.unigear.backend.dto.response.MessageResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.ChatRoom;
import com.unigear.backend.model.Store;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class ComplaintService {
    private static final Set<String> STATUSES = Set.of("PENDING", "APPROVED", "REJECTED");
    private static final int CHAT_LIMIT = 200;

    private final ComplaintDao complaintDao;
    private final StoreDao storeDao;
    private final ChatDao chatDao;

    public ComplaintService(ComplaintDao complaintDao, StoreDao storeDao, ChatDao chatDao) {
        this.complaintDao = complaintDao;
        this.storeDao = storeDao;
        this.chatDao = chatDao;
    }

    // ---------- Customer ----------

    public ComplaintResponse create(Long userId, ComplaintRequest req) {
        Long storeId = req.getStoreId();
        if (req.getOrderId() != null) {
            Map<String, Object> order = complaintDao.findOrderOwner(req.getOrderId());
            // someone else's order looks exactly like a missing one
            if (order == null || !userId.equals(((Number) order.get("user_id")).longValue())) {
                throw new AppException(HttpStatus.NOT_FOUND, "Order not found");
            }
            if (complaintDao.existsForOrder(req.getOrderId())) {
                throw new AppException(HttpStatus.CONFLICT, "This order already has a complaint");
            }
            storeId = ((Number) order.get("store_id")).longValue();      // the shop comes from the order
        } else if (storeId != null) {
            Store store = storeDao.findById(storeId);
            if (store == null) {
                throw new AppException(HttpStatus.NOT_FOUND, "Store not found");
            }
        }
        Long id = complaintDao.insert(userId, storeId, req.getOrderId(), req.getReason().trim());
        return complaintDao.findById(id);
    }

    public List<ComplaintResponse> mine(Long userId) {
        return complaintDao.findByUser(userId);
    }

    public ComplaintResponse getMine(Long userId, Long id) {
        ComplaintResponse c = complaintDao.findById(id);
        if (c == null || !c.getCustomerId().equals(userId)) {
            throw new AppException(HttpStatus.NOT_FOUND, "Complaint not found");
        }
        return c;
    }

    // ---------- Admin ----------

    public List<ComplaintResponse> adminList(String status) {
        if (status == null || status.isBlank()) {
            return complaintDao.findAll(null);
        }
        String s = status.trim().toUpperCase();
        if (!STATUSES.contains(s)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Unknown status " + status);
        }
        return complaintDao.findAll(s);
    }

    public ComplaintResponse resolve(Long adminId, Long id, ResolveComplaintRequest req) {
        requireComplaint(id);
        int changed = complaintDao.resolve(id, req.getStatus(), req.getAdminNote().trim(), adminId);
        if (changed == 0) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Complaint was already resolved");
        }
        return complaintDao.findById(id);
    }

    /**
     * Admin reads (never writes) the chat between the customer and the shop of this complaint.
     * The access is written to complaint_chat_views first, in the same transaction, so a read
     * that is not logged cannot happen.
     */
    @Transactional
    public ComplaintConversationResponse conversation(Long adminId, Long id) {
        ComplaintResponse c = requireComplaint(id);
        if (c.getStoreId() == null) {
            throw new AppException(HttpStatus.BAD_REQUEST, "This complaint is not about a shop, there is no chat to read");
        }
        ChatRoom room = chatDao.findRoom(c.getCustomerId(), c.getStoreId());
        Long roomId = room == null ? null : room.getChatRoomId();
        complaintDao.logChatView(id, adminId, roomId);
        // side "ADMIN": no message is "mine", and markRead is NOT called (reading must not change the chat)
        List<MessageResponse> messages = roomId == null ? List.of() : chatDao.findBefore(roomId, null, CHAT_LIMIT, "ADMIN");
        return new ComplaintConversationResponse(c, roomId, messages);
    }

    public List<ChatViewLogResponse> chatViews(Long id) {
        requireComplaint(id);
        return complaintDao.findChatViews(id);
    }

    private ComplaintResponse requireComplaint(Long id) {
        ComplaintResponse c = complaintDao.findById(id);
        if (c == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "Complaint not found");
        }
        return c;
    }
}
