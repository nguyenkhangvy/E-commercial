package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.ProductVariantRowMapper;
import com.unigear.backend.model.ProductVariant;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;

@Repository
public class ProductVariantDao{
    // The variant label is not a column: it is built from the option values in group order,
    // e.g. "256GB - Đen". Variants without options are labelled "Tiêu chuẩn".
    private static final String SELECT_VARIANT = "select v.*, coalesce(("
            + "select group_concat(ov.value order by o.sort_order separator ' - ') "
            + "from variant_option_values x "
            + "join product_options o on o.option_id = x.option_id "
            + "join product_option_values ov on ov.value_id = x.value_id "
            + "where x.variant_id = v.variant_id), 'Tiêu chuẩn') as name "
            + "from product_variants v ";

    private final JdbcTemplate jdbc;

    public ProductVariantDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public ProductVariant findById(Long variantId) {
        String sql = SELECT_VARIANT + "where v.variant_id = ? and v.deleted_at is null";
        List<ProductVariant> list = jdbc.query(sql, new ProductVariantRowMapper(), variantId);
        if (list.isEmpty()) {
            return null;
        }
        return list.get(0);
    }

    public List<ProductVariant> findByProductId(Long productId) {
        String sql = SELECT_VARIANT + "where v.product_id = ? and v.deleted_at is null order by v.variant_id";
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
        String sql = SELECT_VARIANT + "where v.variant_id = ?";
        List<ProductVariant> list = jdbc.query(sql, new ProductVariantRowMapper(), variantId);
        if (list.isEmpty()) {
            return null;
        }
        return list.get(0);
    }


}
