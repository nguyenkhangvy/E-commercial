package com.unigear.backend.dao;

import com.unigear.backend.dto.response.ConversationResponse;
import com.unigear.backend.dto.response.MessageResponse;
import com.unigear.backend.model.ChatRoom;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Repository
public class ChatDao {
    private final JdbcTemplate jdbc;

    public ChatDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final RowMapper<ChatRoom> ROOM = (rs, i) ->
            new ChatRoom(rs.getLong("chat_room_id"), rs.getLong("customer_id"), rs.getLong("store_id"));

    public ChatRoom findRoom(Long chatRoomId) {
        List<ChatRoom> list = jdbc.query("select * from chat_rooms where chat_room_id = ?", ROOM, chatRoomId);
        return list.isEmpty() ? null : list.get(0);
    }

    public ChatRoom findRoom(Long customerId, Long storeId) {
        List<ChatRoom> list = jdbc.query("select * from chat_rooms where customer_id = ? and store_id = ?",
                ROOM, customerId, storeId);
        return list.isEmpty() ? null : list.get(0);
    }

    public void insertRoom(Long customerId, Long storeId) {
        jdbc.update("insert into chat_rooms (customer_id, store_id) values (?, ?)", customerId, storeId);
    }

    /**
     * Conversation list of one side in ONE query: partner info, last message and unread count.
     * mySide = CUSTOMER -> rooms of this customer; mySide = STORE -> rooms of this store.
     */
    public List<ConversationResponse> findConversations(String mySide, Long ownerId) {
        String where = "CUSTOMER".equals(mySide) ? "r.customer_id = ?" : "r.store_id = ?";
        String sql = "select r.chat_room_id, r.customer_id, r.store_id, s.name as store_name, s.logo_url, "
                + "u.full_name as customer_name, m.content as last_content, m.sent_at as last_sent_at, "
                + "(select count(*) from messages x where x.chat_room_id = r.chat_room_id "
                + "   and x.is_read = false and x.sender_side <> ?) as unread "
                + "from chat_rooms r "
                + "join stores s on s.store_id = r.store_id "
                + "join users u on u.user_id = r.customer_id "
                + "left join messages m on m.message_id = "
                + "   (select max(y.message_id) from messages y where y.chat_room_id = r.chat_room_id) "
                + "where " + where + " "
                + "order by coalesce(m.message_id, 0) desc, r.chat_room_id desc";
        boolean customer = "CUSTOMER".equals(mySide);
        return jdbc.query(sql, (rs, i) -> {
            ConversationResponse c = new ConversationResponse();
            c.setChatRoomId(rs.getLong("chat_room_id"));
            c.setCustomerId(rs.getLong("customer_id"));
            c.setStoreId(rs.getLong("store_id"));
            c.setPartnerName(customer ? rs.getString("store_name") : rs.getString("customer_name"));
            c.setPartnerAvatar(customer ? rs.getString("logo_url") : null);
            c.setLastMessage(rs.getString("last_content"));
            Timestamp t = rs.getTimestamp("last_sent_at");
            c.setLastSentAt(t == null ? null : t.toLocalDateTime());
            c.setUnreadCount(rs.getInt("unread"));
            return c;
        }, mySide, ownerId);
    }

    private static RowMapper<MessageResponse> message(String mySide) {
        return (rs, i) -> new MessageResponse(
                rs.getLong("message_id"),
                rs.getString("sender_side"),
                mySide.equals(rs.getString("sender_side")),
                rs.getString("content"),
                rs.getTimestamp("sent_at").toLocalDateTime(),
                rs.getBoolean("is_read"),
                rs.getString("client_message_id"));
    }

    /** New messages after a known id (used by polling), oldest first. */
    public List<MessageResponse> findAfter(Long roomId, long afterId, int limit, String mySide) {
        String sql = "select * from messages where chat_room_id = ? and message_id > ? order by message_id limit ?";
        return jdbc.query(sql, message(mySide), roomId, afterId, limit);
    }

    /** Older history before a known id (or the latest page when beforeId is null), returned oldest first. */
    public List<MessageResponse> findBefore(Long roomId, Long beforeId, int limit, String mySide) {
        String sql = "select * from messages where chat_room_id = ? and message_id < ? order by message_id desc limit ?";
        List<MessageResponse> list = new ArrayList<>(jdbc.query(sql, message(mySide),
                roomId, beforeId == null ? Long.MAX_VALUE : beforeId, limit));
        Collections.reverse(list);
        return list;
    }

    public MessageResponse findByClientId(Long roomId, String clientMessageId, String mySide) {
        List<MessageResponse> list = jdbc.query(
                "select * from messages where chat_room_id = ? and client_message_id = ?",
                message(mySide), roomId, clientMessageId);
        return list.isEmpty() ? null : list.get(0);
    }

    public MessageResponse findMessage(Long messageId, String mySide) {
        List<MessageResponse> list = jdbc.query("select * from messages where message_id = ?", message(mySide), messageId);
        return list.isEmpty() ? null : list.get(0);
    }

    public Long insertMessage(Long roomId, String senderSide, String content, String clientMessageId) {
        String sql = "insert into messages (chat_room_id, sender_side, content, client_message_id) values (?,?,?,?)";
        KeyHolder key = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, roomId);
            ps.setString(2, senderSide);
            ps.setString(3, content);
            ps.setString(4, clientMessageId);
            return ps;
        }, key);
        return key.getKey().longValue();
    }

    /** Opening a conversation marks the other side's messages as read. */
    public int markRead(Long roomId, String mySide) {
        return jdbc.update("update messages set is_read = true "
                + "where chat_room_id = ? and sender_side <> ? and is_read = false", roomId, mySide);
    }
}
