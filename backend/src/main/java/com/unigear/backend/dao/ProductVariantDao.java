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
}
