package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.CartItemRowMapper;
import com.unigear.backend.model.CartItem;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class CartItemDao {
    private final JdbcTemplate jdbc;
    public CartItemDao(JdbcTemplate jdbc){
        this.jdbc = jdbc;
    }

    // Always in variant_id order: checkout locks the variant rows in this order (see OrderService.placeOrder)
    public List<CartItem> findByUserId(Long userId){
        String sql = "select * from cart_items where user_id = ? order by variant_id";
        return jdbc.query(sql, new CartItemRowMapper(), userId);
    }

    public CartItem findByUserIdAndVariantId(Long userId, Long variantId){
        String sql = "select c.* from cart_items c where c.user_id = ? and c.variant_id = ?";
        List<CartItem> list = jdbc.query(sql, new CartItemRowMapper(), userId, variantId);
        if(list.isEmpty()){
            return null;
        }
        return list.get(0);
    }

    public int insert(CartItem c){
        String sql = "insert into cart_items(user_id, variant_id, quantity, is_selected) values (?,?,?,?) ";
        return jdbc.update(sql, c.getUserId(), c.getVariantId(), c.getQuantity(), c.getIsSelected());
    }

    public int update(CartItem c){
        String sql = "update cart_items set quantity = ?, is_selected = ? where user_id = ? and variant_id = ?";
        return jdbc.update(sql, c.getQuantity(), c.getIsSelected(), c.getUserId(), c.getVariantId());
    }

    public int delete(Long userId, Long variantId){
        String sql = "delete from cart_items where user_id = ? and variant_id = ? ";
        return jdbc.update(sql, userId, variantId);
    }

    // After checkout: remove the items that were ordered
    public int deleteSelectedByUserId(Long userId) {
        String sql = "delete from cart_items where user_id = ? and is_selected = true";
        return jdbc.update(sql, userId);
    }

}
