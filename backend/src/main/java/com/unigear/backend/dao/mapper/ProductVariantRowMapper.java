package com.unigear.backend.dao.mapper;

import com.unigear.backend.model.ProductVariant;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;

public class ProductVariantRowMapper implements RowMapper<ProductVariant> {


    @Override
    public ProductVariant mapRow(ResultSet rs, int rowNum) throws SQLException {
        ProductVariant p = new ProductVariant();
        p.setVariantId(rs.getLong("variant_id"));
        p.setProductId(rs.getLong("product_id"));
        p.setName(rs.getString("name"));
        p.setPrice(rs.getBigDecimal("price"));
        p.setStock(rs.getInt("stock"));
        p.setImageUrl(rs.getString("image_url"));
        Timestamp deleted = rs.getTimestamp("deleted_at");
        if(deleted != null){
            p.setDeletedAt(deleted.toLocalDateTime());
        }
        return p;
    }
}
