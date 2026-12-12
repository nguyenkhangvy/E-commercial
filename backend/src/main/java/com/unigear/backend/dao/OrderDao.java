package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.OrderRowMapper;
import com.unigear.backend.dto.request.OrderFilter;
import com.unigear.backend.dto.request.PageQuery;
import com.unigear.backend.model.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Repository
public class OrderDao {
    private final JdbcTemplate jdbc;

    public OrderDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Long insert(Order o){
        final String sql = "insert into orders(user_id, store_id, payment_method, shipping_fee, "
                + "recipient_name, phone, address) values (?,?,?,?,?,?,?)";
        final Order order = o;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbc.update(new PreparedStatementCreator(){
            @Override
            public PreparedStatement createPreparedStatement(Connection con) throws SQLException{
                PreparedStatement ps = con.prepareStatement(sql, PreparedStatement.RETURN_GENERATED_KEYS);
                ps.setLong(1, order.getUserId());
                ps.setLong(2, order.getStoreId());
                ps.setString(3, order.getPaymentMethod());
                ps.setBigDecimal(4, order.getShippingFee());
                ps.setString(5, order.getRecipientName());
                ps.setString(6, order.getPhone());
                ps.setString(7, order.getAddress());
                return ps;

            }
        }, keyHolder);
        return keyHolder.getKey().longValue();
    }

    public Order findById(Long orderId) {
        String sql = "select * from orders where order_id = ?";
        List<Order> list = jdbc.query(sql, new OrderRowMapper(), orderId);
        if (list.isEmpty()) {
            return null;
        }
        return list.get(0);
    }

    // Orders of one customer, newest first
    public List<Order> findByUserId(Long userId) {
        String sql = "select * from orders where user_id = ? order by created_at desc, order_id desc";
        return jdbc.query(sql, new OrderRowMapper(), userId);
    }

    // Orders of one store (for the seller), newest first
    public List<Order> findByStoreId(Long storeId) {
        String sql = "select * from orders where store_id = ? order by created_at desc, order_id desc";
        return jdbc.query(sql, new OrderRowMapper(), storeId);
    }

    // For the auto-cancel job: orders still waiting for the shop, created before the cutoff (index status, created_at)
    public List<Long> findPendingIdsCreatedBefore(LocalDateTime cutoff) {
        String sql = "select order_id from orders where status = 'PENDING' and created_at < ? order by order_id";
        return jdbc.queryForList(sql, Long.class, cutoff);
    }

    // Order total = shipping fee + its lines (quantity x the unit price saved at checkout)
    private static final String TOTAL = "(o.shipping_fee + (select coalesce(sum(oi.quantity * oi.unit_price), 0) "
            + "from order_items oi where oi.order_id = o.order_id))";

    // Fields the order lists may sort by, and the SQL behind each one (whitelist)
    public static final Map<String, String> SORT_COLUMNS = Map.of(
            "createdAt", "o.created_at",
            "total", "total_amount",
            "status", "o.status");

    // One page of orders. customerId / storeId limit the list to one customer or one shop (null = no limit)
    public List<Order> searchPage(OrderFilter f, Long customerId, Long storeId, PageQuery page) {
        StringBuilder sql = new StringBuilder("select o.*, " + TOTAL + " as total_amount ");
        List<Object> params = new ArrayList<>();
        appendSearchFromWhere(sql, params, f, customerId, storeId);
        sql.append(page.orderBy(SORT_COLUMNS, "o.created_at desc, o.order_id desc", "o.order_id desc"));
        sql.append(" limit ? offset ?");
        params.add(page.getSize());
        params.add(page.offset());
        return jdbc.query(sql.toString(), new OrderRowMapper(), params.toArray());
    }

    public long countSearch(OrderFilter f, Long customerId, Long storeId) {
        StringBuilder sql = new StringBuilder("select count(*) ");
        List<Object> params = new ArrayList<>();
        appendSearchFromWhere(sql, params, f, customerId, storeId);
        Long count = jdbc.queryForObject(sql.toString(), Long.class, params.toArray());
        return count == null ? 0 : count;
    }

    // FROM + WHERE shared by the page and the count query; every value is a "?" parameter
    private void appendSearchFromWhere(StringBuilder sql, List<Object> params, OrderFilter f,
                                       Long customerId, Long storeId) {
        sql.append("from orders o where 1 = 1");
        if (customerId != null) {
            sql.append(" and o.user_id = ?");
            params.add(customerId);
        }
        if (storeId != null) {
            sql.append(" and o.store_id = ?");
            params.add(storeId);
        }
        if (f.getStatus() != null) {
            sql.append(" and o.status = ?");
            params.add(f.getStatus());
        }
        if (f.getFrom() != null) {
            sql.append(" and o.created_at >= ?");
            params.add(f.getFrom().atStartOfDay());
        }
        if (f.getTo() != null) {   // "to" is a whole day: everything before the next midnight
            sql.append(" and o.created_at < ?");
            params.add(f.getTo().plusDays(1).atStartOfDay());
        }
        if (f.getMinTotal() != null) {
            sql.append(" and ").append(TOTAL).append(" >= ?");
            params.add(f.getMinTotal());
        }
        if (f.getMaxTotal() != null) {
            sql.append(" and ").append(TOTAL).append(" <= ?");
            params.add(f.getMaxTotal());
        }
        if (f.getQ() != null && !f.getQ().isBlank()) {
            String text = f.getQ().trim();
            sql.append(" and (o.recipient_name like ? or o.phone like ? or cast(o.order_id as char) = ?)");
            params.add("%" + text + "%");
            params.add("%" + text + "%");
            params.add(text);
        }
    }

    // Change status only if the order is still in "fromStatus".
    // If someone else changed it first (e.g. customer cancels while seller confirms),
    // no row is updated and this returns 0, so we never refund or restock twice.
    public int updateStatus(Long orderId, String fromStatus, String toStatus, String cancelReason){
        String sql = "update orders set status = ?, cancel_reason = ? where order_id = ? and status = ?";
        return jdbc.update(sql, toStatus, cancelReason, orderId, fromStatus);
    }

}
