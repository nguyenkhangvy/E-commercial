package com.unigear.backend.dao.mapper;

import com.unigear.backend.model.CartItem;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.sql.SQLException;

public class CartItemRowMapper implements RowMapper<CartItem> {
    @Override
    public CartItem mapRow(ResultSet rs, int rowNum) throws SQLException {
        CartItem c = new CartItem();
        c.setUserId(rs.getLong("user_id"));
        c.setVariantId(rs.getLong("variant_id"));
        c.setQuantity(rs.getInt("quantity"));
        c.setIsSelected(rs.getBoolean("is_selected"));
        return c;
    }
}
