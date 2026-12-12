package com.unigear.backend.service;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dao.ChatDao;
import com.unigear.backend.dao.StoreDao;
import com.unigear.backend.dto.response.ConversationResponse;
import com.unigear.backend.dto.response.MessageResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.ChatRoom;
import com.unigear.backend.model.Store;
import jakarta.servlet.http.HttpSession;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;

/** Customer <-> Shop text chat. Only the two participants of a conversation can read or write it. */
@Service
public class ConversationService {
    private static final int DEFAULT_PAGE = 50;
    private static final int MAX_PAGE = 100;

    private final ChatDao chatDao;
    private final StoreDao storeDao;

    public ConversationService(ChatDao chatDao, StoreDao storeDao) {
        this.chatDao = chatDao;
        this.storeDao = storeDao;
    }

    /** Who is calling: side CUSTOMER (ownerId = user id) or side STORE (ownerId = store id of the seller). */
    public record Participant(String side, Long ownerId) {
        boolean owns(ChatRoom room) {
            return "CUSTOMER".equals(side) ? room.getCustomerId().equals(ownerId) : room.getStoreId().equals(ownerId);
        }
    }

    /** Result of sending: created=false when the same clientMessageId was already saved (retry). */
    public record SendResult(MessageResponse message, boolean created) {
    }

    public Participant participant(HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        Object role = session.getAttribute(AuthHelper.SESSION_ROLE);
        if ("CUSTOMER".equals(role)) {
            return new Participant("CUSTOMER", userId);
        }
        if ("SELLER".equals(role)) {
            Store store = storeDao.findByOwnerId(userId);
            if (store == null) {
                throw new AppException(HttpStatus.FORBIDDEN, "You do not have a store");
            }
            return new Participant("STORE", store.getStoreId());
        }
        throw new AppException(HttpStatus.FORBIDDEN, "Only customers and sellers can chat");
    }

    public List<ConversationResponse> list(Participant me) {
        return chatDao.findConversations(me.side(), me.ownerId());
    }

    /** Customer opens the conversation with a store; returns the existing one if it is already there. */
    public ConversationResponse open(Participant me, Long storeId) {
        if (!"CUSTOMER".equals(me.side())) {
            throw new AppException(HttpStatus.FORBIDDEN, "Only customers can start a conversation");
        }
        Store store = storeDao.findById(storeId);
        if (store == null || !"ACTIVE".equals(store.getStatus())) {
            throw new AppException(HttpStatus.NOT_FOUND, "Store not found");
        }
        if (chatDao.findRoom(me.ownerId(), storeId) == null) {
            try {
                chatDao.insertRoom(me.ownerId(), storeId);
            } catch (DuplicateKeyException e) {
                // two clicks at the same time: UNIQUE(customer_id, store_id) kept only one room, which is fine
            }
        }
        Long roomId = chatDao.findRoom(me.ownerId(), storeId).getChatRoomId();
        return list(me).stream().filter(c -> c.getChatRoomId().equals(roomId)).findFirst().orElseThrow();
    }

    /**
     * afterId  -> only newer messages (polling every few seconds)
     * beforeId -> older history page; neither -> the latest page.
     */
    public List<MessageResponse> messages(Participant me, Long roomId, Long afterId, Long beforeId, Integer limit) {
        requireRoom(me, roomId);
        int size = limit == null ? DEFAULT_PAGE : Math.max(1, Math.min(limit, MAX_PAGE));
        List<MessageResponse> result = afterId != null
                ? chatDao.findAfter(roomId, afterId, size, me.side())
                : chatDao.findBefore(roomId, beforeId, size, me.side());
        chatDao.markRead(roomId, me.side());
        return result;
    }

    public SendResult send(Participant me, Long roomId, String content, String clientMessageId) {
        requireRoom(me, roomId);
        String text = content.trim();
        if (text.isEmpty()) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Message must not be empty");
        }
        // Retry of a message that already reached the server: return it instead of saving it twice
        MessageResponse existing = chatDao.findByClientId(roomId, clientMessageId, me.side());
        if (existing != null) {
            return new SendResult(existing, false);
        }
        try {
            Long id = chatDao.insertMessage(roomId, me.side(), text, clientMessageId);
            return new SendResult(chatDao.findMessage(id, me.side()), true);
        } catch (DuplicateKeyException e) {
            // the same retry arrived twice at the same moment; UNIQUE(chat_room_id, client_message_id) stopped it
            return new SendResult(chatDao.findByClientId(roomId, clientMessageId, me.side()), false);
        }
    }

    // Not a participant -> 404 (do not reveal that the conversation exists)
    private ChatRoom requireRoom(Participant me, Long roomId) {
        ChatRoom room = chatDao.findRoom(roomId);
        if (room == null || !me.owns(room)) {
            throw new AppException(HttpStatus.NOT_FOUND, "Conversation not found");
        }
        return room;
    }
}
