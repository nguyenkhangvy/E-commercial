package com.unigear.backend.dao.mapper;

import com.unigear.backend.model.ProductOption;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.sql.SQLException;

public class ProductOptionRowMapper implements RowMapper<ProductOption> {

    @Override
    public ProductOption mapRow(ResultSet rs, int rowNum) throws SQLException {
        ProductOption o = new ProductOption();
        o.setOptionId(rs.getLong("option_id"));
        o.setProductId(rs.getLong("product_id"));
        o.setName(rs.getString("name"));
        o.setSortOrder(rs.getInt("sort_order"));
        return o;
    }
}
