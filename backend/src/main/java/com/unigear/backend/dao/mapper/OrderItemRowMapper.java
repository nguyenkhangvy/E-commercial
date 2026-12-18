package com.unigear.backend.dao.mapper;

import com.unigear.backend.model.OrderItem;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.sql.SQLException;

public class OrderItemRowMapper implements RowMapper<OrderItem> {
    @Override
    public OrderItem mapRow(ResultSet rs, int rowNum) throws SQLException {
        OrderItem i = new OrderItem();
        i.setOrderItemId(rs.getLong("order_item_id"));
        i.setOrderId(rs.getLong("order_id"));
        i.setVariantId(rs.getLong("variant_id"));
        i.setQuantity(rs.getInt("quantity"));
        i.setProductName(rs.getString("product_name"));
        i.setVariantName(rs.getString("variant_name"));
        i.setUnitPrice(rs.getBigDecimal("unit_price"));
        i.setRating(rs.getObject("rating", Integer.class));
        return i;
    }
}