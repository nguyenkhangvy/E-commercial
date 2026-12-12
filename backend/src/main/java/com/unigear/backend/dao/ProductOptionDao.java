package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.ProductOptionRowMapper;
import com.unigear.backend.dto.response.ProductOptionResponse;
import com.unigear.backend.model.ProductOption;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Reads variant options (product_options / product_option_values / variant_option_values).
 * Each method is ONE query for the whole product, so the API does not run one query per variant (N+1).
 */
@Repository
public class ProductOptionDao {
    private final JdbcTemplate jdbc;

    public ProductOptionDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Option groups of a product with their values, in display order. */
    public List<ProductOptionResponse> findOptions(Long productId) {
        String sql = "select o.option_id, o.name, ov.value from product_options o "
                + "join product_option_values ov on ov.option_id = o.option_id "
                + "where o.product_id = ? order by o.sort_order, ov.sort_order";
        Map<Long, ProductOptionResponse> groups = new LinkedHashMap<>();
        jdbc.query(sql, rs -> {
            ProductOptionResponse g = groups.computeIfAbsent(rs.getLong("option_id"),
                    id -> { ProductOptionResponse r = new ProductOptionResponse(); r.setOptionId(id); return r; });
            g.setName(rs.getString("name"));
            g.getValues().add(rs.getString("value"));
        }, productId);
        return List.copyOf(groups.values());
    }

    /** variantId -> {option name -> chosen value}, e.g. 101 -> {"Phiên bản":"256GB","Màu sắc":"Đen"}. */
    public Map<Long, Map<String, String>> findVariantOptions(Long productId) {
        String sql = "select x.variant_id, o.name, ov.value from variant_option_values x "
                + "join product_variants v on v.variant_id = x.variant_id "
                + "join product_options o on o.option_id = x.option_id "
                + "join product_option_values ov on ov.value_id = x.value_id "
                + "where v.product_id = ? order by x.variant_id, o.sort_order";
        Map<Long, Map<String, String>> result = new LinkedHashMap<>();
        jdbc.query(sql, rs -> {
            result.computeIfAbsent(rs.getLong("variant_id"), id -> new LinkedHashMap<>())
                    .put(rs.getString("name"), rs.getString("value"));
        }, productId);
        return result;
    }

    // ---------- Used by the seller when creating / editing variants ----------

    /** Option groups of a product (only this table's columns), in display order. */
    public List<ProductOption> findByProductId(Long productId) {
        String sql = "select * from product_options where product_id = ? order by sort_order, option_id";
        return jdbc.query(sql, new ProductOptionRowMapper(), productId);
    }

    /** Creates an option group (e.g. "Màu sắc") and returns its new option_id. */
    public Long insertOption(Long productId, String name, int sortOrder) {
        final String sql = "insert into product_options(product_id, name, sort_order) values (?,?,?)";
        final Long pid = productId;
        final String optionName = name;
        final int order = sortOrder;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbc.update(new PreparedStatementCreator() {
            @Override
            public PreparedStatement createPreparedStatement(Connection con) throws SQLException {
                PreparedStatement ps = con.prepareStatement(sql, PreparedStatement.RETURN_GENERATED_KEYS);
                ps.setLong(1, pid);
                ps.setString(2, optionName);
                ps.setInt(3, order);
                return ps;
            }
        }, keyHolder);
        return keyHolder.getKey().longValue();
    }

    /** Creates a value inside a group (e.g. "Đen" in "Màu sắc") and returns its new value_id. */
    public Long insertValue(Long optionId, String value, int sortOrder) {
        final String sql = "insert into product_option_values(option_id, value, sort_order) values (?,?,?)";
        final Long oid = optionId;
        final String text = value;
        final int order = sortOrder;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbc.update(new PreparedStatementCreator() {
            @Override
            public PreparedStatement createPreparedStatement(Connection con) throws SQLException {
                PreparedStatement ps = con.prepareStatement(sql, PreparedStatement.RETURN_GENERATED_KEYS);
                ps.setLong(1, oid);
                ps.setString(2, text);
                ps.setInt(3, order);
                return ps;
            }
        }, keyHolder);
        return keyHolder.getKey().longValue();
    }

    /** value_id of a value inside a group, or null if the group does not have this value yet. */
    public Long findValueId(Long optionId, String value) {
        String sql = "select value_id from product_option_values where option_id = ? and value = ?";
        List<Long> ids = jdbc.queryForList(sql, Long.class, optionId, value);
        if (ids.isEmpty()) {
            return null;
        }
        return ids.get(0);
    }

    /** How many values a group already has: used as sort_order for the next new value. */
    public int countValues(Long optionId) {
        String sql = "select count(*) from product_option_values where option_id = ?";
        Integer count = jdbc.queryForObject(sql, Integer.class, optionId);
        return count;
    }

    /** Links a variant to the value it picked in one group. */
    public int insertVariantValue(Long variantId, Long optionId, Long valueId) {
        String sql = "insert into variant_option_values(variant_id, option_id, value_id) values (?,?,?)";
        return jdbc.update(sql, variantId, optionId, valueId);
    }

    /**
     * One key per live variant of a product: its value_ids in group order, joined by ",", e.g. "12,40".
     * A variant without options gives "". Used to block two variants with the same values.
     * (The joins only link the variant to its chosen values; no other table's data is returned.)
     */
    public List<String> findVariantValueKeys(Long productId) {
        String sql = "select coalesce(group_concat(x.value_id order by o.sort_order separator ','), '') "
                + "from product_variants v "
                + "left join variant_option_values x on x.variant_id = v.variant_id "
                + "left join product_options o on o.option_id = x.option_id "
                + "where v.product_id = ? and v.deleted_at is null "
                + "group by v.variant_id";
        return jdbc.queryForList(sql, String.class, productId);
    }
}
