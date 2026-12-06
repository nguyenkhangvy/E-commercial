package com.unigear.backend.dao;


import com.unigear.backend.dao.mapper.ProductRowMapper;
import com.unigear.backend.model.Product;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;

@Repository
public class ProductDao {
    private final JdbcTemplate jdbc;

    public ProductDao(JdbcTemplate jdbc){
        this.jdbc = jdbc;
    }

    public Product findById(Long productId){
        String sql = "select * from products p where p.product_id = ? and p.deleted_at is null";
        List<Product> products = jdbc.query(sql, new ProductRowMapper(), productId);
        if(products.isEmpty()){
            return null;
        }
        return products.get(0);
    }

    public List<Product> findByStoreId(Long storeId){
        String sql = "select * from products p where p.store_id = ? and deleted_at is null order by created_at desc";
        return jdbc.query(sql, new ProductRowMapper(), storeId);
    }

    public List<Product> search(String keyword, Long categoryId) {
        StringBuilder sql = new StringBuilder("select * from products where deleted_at is null ");
        List<Object> params = new ArrayList<>();

        if (keyword != null && !keyword.isBlank()) {
            sql.append(" AND name LIKE ?");
            params.add("%" + keyword + "%");
        }
        if (categoryId != null) {
            sql.append(" AND category_id = ?");
            params.add(categoryId);
        }
        sql.append(" ORDER BY created_at DESC");

        return jdbc.query(sql.toString(), new ProductRowMapper(), params.toArray());
    }

    public int insert(Product p){
        String sql = "insert into products(category_id, store_id, name, description, thumbnail_url) values (?,?,?,?,?)";
        return jdbc.update(sql, p.getCategoryId(), p.getStoreId(), p.getName(), p.getDescription(), p.getThumbnailUrl());
    }


}
