package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.OrderItemRowMapper;
import com.unigear.backend.model.OrderItem;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class OrderItemDao {
    private final JdbcTemplate jdbc;

    public OrderItemDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public int insert(OrderItem i){
        String sql = "insert into order_items(variant_id, order_id, quantity, product_name, variant_name, unit_price) "
                + "values(?,?,?,?,?,?)";
        return jdbc.update(sql, i.getVariantId(), i.getOrderId(), i.getQuantity(),
                i.getProductName(), i.getVariantName(), i.getUnitPrice());
    }

    public List<OrderItem> findByOrderId(Long orderId){
        String sql = "select * from order_items where order_id = ?";
        return jdbc.query(sql, new OrderItemRowMapper(), orderId);
    }
}
