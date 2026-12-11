package com.unigear.backend.dao;

import com.unigear.backend.dto.response.ProductOptionResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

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
}
