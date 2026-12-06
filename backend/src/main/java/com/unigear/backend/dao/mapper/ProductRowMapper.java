package com.unigear.backend.dao.mapper;

import com.unigear.backend.model.Product;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;

public class ProductRowMapper implements RowMapper<Product> {
    @Override
    public Product mapRow(ResultSet rs, int rowNum) throws SQLException {
        Product p = new Product();
        p.setProductId(rs.getLong("product_id"));
        p.setStoreId(rs.getLong("store_id"));
        p.setCategoryId(rs.getLong("category_id"));
        p.setName(rs.getString("name"));
        p.setDescription(rs.getString("description"));
        p.setThumbnailUrl(rs.getString("thumbnail_url"));
        p.setStatus(rs.getString("status"));
        p.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());

        Timestamp deleted = rs.getTimestamp("deleted_at");
        if(deleted != null){
            p.setDeletedAt(rs.getTimestamp("deleted_at").toLocalDateTime());
        }
        return p;
    }
}
