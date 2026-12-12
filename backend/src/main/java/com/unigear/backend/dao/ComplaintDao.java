package com.unigear.backend.dao;

import com.unigear.backend.dto.response.ChatViewLogResponse;
import com.unigear.backend.dto.response.ComplaintResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.List;
import java.util.Map;

@Repository
public class ComplaintDao {
    private final JdbcTemplate jdbc;

    public ComplaintDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Complaint + customer name + store name in one query
    private static final String SELECT = "select c.*, u.full_name as customer_name, s.name as store_name "
            + "from complaints c join users u on u.user_id = c.user_id "
            + "left join stores s on s.store_id = c.store_id ";

    private static final RowMapper<ComplaintResponse> MAPPER = (rs, i) -> {
        ComplaintResponse r = new ComplaintResponse();
        r.setComplaintId(rs.getLong("complaint_id"));
        r.setCustomerId(rs.getLong("user_id"));
        r.setCustomerName(rs.getString("customer_name"));
        long store = rs.getLong("store_id");
        r.setStoreId(rs.wasNull() ? null : store);
        r.setStoreName(rs.getString("store_name"));
        long order = rs.getLong("order_id");
        r.setOrderId(rs.wasNull() ? null : order);
        r.setReason(rs.getString("reason"));
        r.setStatus(rs.getString("status"));
        r.setAdminNote(rs.getString("admin_note"));
        r.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
        Timestamp resolved = rs.getTimestamp("resolved_at");
        r.setResolvedAt(resolved == null ? null : resolved.toLocalDateTime());
        return r;
    };

    public ComplaintResponse findById(Long id) {
        List<ComplaintResponse> list = jdbc.query(SELECT + "where c.complaint_id = ?", MAPPER, id);
        return list.isEmpty() ? null : list.get(0);
    }

    public List<ComplaintResponse> findByUser(Long userId) {
        return jdbc.query(SELECT + "where c.user_id = ? order by c.complaint_id desc", MAPPER, userId);
    }

    public List<ComplaintResponse> findAll(String status) {
        if (status == null) {
            return jdbc.query(SELECT + "order by c.status = 'PENDING' desc, c.complaint_id desc", MAPPER);
        }
        return jdbc.query(SELECT + "where c.status = ? order by c.complaint_id desc", MAPPER, status);
    }

    /** Owner (user_id) and store of an order, or null if the order does not exist. */
    public Map<String, Object> findOrderOwner(Long orderId) {
        List<Map<String, Object>> list = jdbc.queryForList("select user_id, store_id from orders where order_id = ?", orderId);
        return list.isEmpty() ? null : list.get(0);
    }

    public boolean existsForOrder(Long orderId) {
        return jdbc.queryForObject("select count(*) from complaints where order_id = ?", Integer.class, orderId) > 0;
    }

    public Long insert(Long userId, Long storeId, Long orderId, String reason) {
        String sql = "insert into complaints (user_id, store_id, order_id, reason) values (?,?,?,?)";
        KeyHolder key = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, userId);
            if (storeId == null) ps.setNull(2, Types.BIGINT); else ps.setLong(2, storeId);
            if (orderId == null) ps.setNull(3, Types.BIGINT); else ps.setLong(3, orderId);
            ps.setString(4, reason);
            return ps;
        }, key);
        return key.getKey().longValue();
    }

    /**
     * Resolves only if still PENDING. The status check is inside the UPDATE, so two admins
     * clicking at the same time cannot both resolve it: the second update changes 0 rows.
     */
    public int resolve(Long id, String status, String note, Long adminId) {
        String sql = "update complaints set status = ?, admin_note = ?, resolved_by = ?, resolved_at = now() "
                + "where complaint_id = ? and status = 'PENDING'";
        return jdbc.update(sql, status, note, adminId, id);
    }

    public void logChatView(Long complaintId, Long adminId, Long chatRoomId) {
        jdbc.update("insert into complaint_chat_views (complaint_id, admin_id, chat_room_id) values (?,?,?)",
                complaintId, adminId, chatRoomId);
    }

    public List<ChatViewLogResponse> findChatViews(Long complaintId) {
        String sql = "select v.view_id, u.full_name, v.chat_room_id, v.viewed_at from complaint_chat_views v "
                + "join users u on u.user_id = v.admin_id where v.complaint_id = ? order by v.view_id desc";
        return jdbc.query(sql, (rs, i) -> {
            long room = rs.getLong("chat_room_id");
            return new ChatViewLogResponse(rs.getLong("view_id"), rs.getString("full_name"),
                    rs.wasNull() ? null : room, rs.getTimestamp("viewed_at").toLocalDateTime());
        }, complaintId);
    }
}
