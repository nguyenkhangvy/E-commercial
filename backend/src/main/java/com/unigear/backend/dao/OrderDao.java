package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.OrderRowMapper;
import com.unigear.backend.model.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.List;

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

    // Change status only if the order is still in "fromStatus".
    // If someone else changed it first (e.g. customer cancels while seller confirms),
    // no row is updated and this returns 0, so we never refund or restock twice.
    public int updateStatus(Long orderId, String fromStatus, String toStatus, String cancelReason){
        String sql = "update orders set status = ?, cancel_reason = ? where order_id = ? and status = ?";
        return jdbc.update(sql, toStatus, cancelReason, orderId, fromStatus);
    }

}
