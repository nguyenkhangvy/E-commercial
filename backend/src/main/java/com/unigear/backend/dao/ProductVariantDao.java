package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.ProductVariantRowMapper;
import com.unigear.backend.model.ProductVariant;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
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

    // Current stock read with "for update" (a locking read). Inside a transaction a plain SELECT returns the
    // transaction's snapshot, which can be old; a locking read always returns the newest committed row.
    // placeOrder uses it to tell the customer how many are really left.
    public int findStockForUpdate(Long variantId) {
        String sql = "select stock from product_variants where variant_id = ? for update";
        List<Integer> rows = jdbc.queryForList(sql, Integer.class, variantId);
        return rows.isEmpty() ? 0 : rows.get(0);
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

    // Seller adds a variant and gets back the new variant_id
    public Long insert(ProductVariant v) {
        final String sql = "insert into product_variants(product_id, price, stock, image_url) values (?,?,?,?)";
        final ProductVariant variant = v;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbc.update(new PreparedStatementCreator() {
            @Override
            public PreparedStatement createPreparedStatement(Connection con) throws SQLException {
                PreparedStatement ps = con.prepareStatement(sql, PreparedStatement.RETURN_GENERATED_KEYS);
                ps.setLong(1, variant.getProductId());
                ps.setBigDecimal(2, variant.getPrice());
                ps.setInt(3, variant.getStock());
                ps.setString(4, variant.getImageUrl());
                return ps;
            }
        }, keyHolder);
        return keyHolder.getKey().longValue();
    }

    // Seller changes price / stock / image of one variant.
    // Old orders are not affected: order_items keeps its own unit_price snapshot
    public int update(ProductVariant v) {
        String sql = "update product_variants set price = ?, stock = ?, image_url = ? "
                + "where variant_id = ? and deleted_at is null";
        return jdbc.update(sql, v.getPrice(), v.getStock(), v.getImageUrl(), v.getVariantId());
    }

    public int softDelete(Long variantId) {
        String sql = "update product_variants set deleted_at = now() where variant_id = ? and deleted_at is null";
        return jdbc.update(sql, variantId);
    }

    // When a product is deleted, all of its variants are deleted too
    public int softDeleteByProductId(Long productId) {
        String sql = "update product_variants set deleted_at = now() where product_id = ? and deleted_at is null";
        return jdbc.update(sql, productId);
    }
}
