package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.ProductVariantRowMapper;
import com.unigear.backend.model.ProductVariant;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;

@Repository
public class ProductVariantDao{
    private final JdbcTemplate jdbc;

    public ProductVariantDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public ProductVariant findById(Long variantId) {
        String sql = "select * from product_variants where variant_id = ? and deleted_at is null";
        List<ProductVariant> list = jdbc.query(sql, new ProductVariantRowMapper(), variantId);
        if (list.isEmpty()) {
            return null;
        }
        return list.get(0);
    }

    public List<ProductVariant> findByProductId(Long productId) {
        String sql = "select * from product_variants where product_id = ? and deleted_at is null";
        return jdbc.query(sql, new ProductVariantRowMapper(), productId);
    }

    public BigDecimal findMinPrice(Long productId) {
        String sql = "select min(price) from product_variants where product_id = ? and deleted_at is null";
        return jdbc.queryForObject(sql, BigDecimal.class, productId);
    }

    // Take items out of stock. "stock >= ?" makes sure stock never goes below 0:
    // if there is not enough stock, no row is updated and this returns 0
    public int decreaseStock(Long variantId, int quantity) {
        String sql = "update product_variants set stock = stock - ? where variant_id = ? and stock >= ?";
        return jdbc.update(sql, quantity, variantId, quantity);
    }

    // Put items back into stock (when an order is cancelled)
    public int increaseStock(Long variantId, int quantity) {
        String sql = "update product_variants set stock = stock + ? where variant_id = ?";
        return jdbc.update(sql, quantity, variantId);
    }

    // For order history: also returns variants that were soft-deleted later
    public ProductVariant findByIdIncludeDeleted(Long variantId) {
        String sql = "select * from product_variants where variant_id = ?";
        List<ProductVariant> list = jdbc.query(sql, new ProductVariantRowMapper(), variantId);
        if (list.isEmpty()) {
            return null;
        }
        return list.get(0);
    }


}
