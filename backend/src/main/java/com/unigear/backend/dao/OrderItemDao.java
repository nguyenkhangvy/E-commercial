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
        // rating: the stars the customer gave this line, null when it is not rated yet (one review per line at most)
        String sql = "select oi.*, r.rating from order_items oi "
                + "left join reviews r on r.order_item_id = oi.order_item_id where oi.order_id = ?";
        return jdbc.query(sql, new OrderItemRowMapper(), orderId);
    }
}
