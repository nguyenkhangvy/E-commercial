package com.unigear.backend.dao;


import com.unigear.backend.dao.mapper.ProductRowMapper;
import com.unigear.backend.model.Product;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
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
        // Public shop page: only products that passed Admin review
        String sql = "select * from products p where p.store_id = ? and p.status = 'APPROVED' "
                + "and p.deleted_at is null order by p.created_at desc";
        return jdbc.query(sql, new ProductRowMapper(), storeId);
    }

    public List<Product> search(String keyword, Long categoryId) {
        // Public search (customers, chatbot): only APPROVED products of ACTIVE stores.
        // Admin/Seller screens need their own query that can also list PENDING/REJECTED/HIDDEN.
        StringBuilder sql = new StringBuilder(
                "select p.* from products p join stores s on s.store_id = p.store_id "
                + "where p.deleted_at is null and p.status = 'APPROVED' and s.status = 'ACTIVE' ");
        List<Object> params = new ArrayList<>();

        if (keyword != null && !keyword.isBlank()) {
            sql.append(" AND p.name LIKE ?");
            params.add("%" + keyword + "%");
        }
        if (categoryId != null) {
            sql.append(" AND p.category_id = ?");
            params.add(categoryId);
        }
        sql.append(" ORDER BY p.created_at DESC");

        return jdbc.query(sql.toString(), new ProductRowMapper(), params.toArray());
    }

    // Seller creates a product and gets back the new product_id (auto_increment).
    // status is written explicitly as APPROVED, so the product shows up in the shop right away
    public Long insert(Product p) {
        final String sql = "insert into products(category_id, store_id, name, description, thumbnail_url, status) "
                + "values (?,?,?,?,?,?)";
        final Product product = p;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbc.update(new PreparedStatementCreator() {
            @Override
            public PreparedStatement createPreparedStatement(Connection con) throws SQLException {
                PreparedStatement ps = con.prepareStatement(sql, PreparedStatement.RETURN_GENERATED_KEYS);
                ps.setLong(1, product.getCategoryId());
                ps.setLong(2, product.getStoreId());
                ps.setString(3, product.getName());
                ps.setString(4, product.getDescription());
                ps.setString(5, product.getThumbnailUrl());
                ps.setString(6, product.getStatus());
                return ps;
            }
        }, keyHolder);
        return keyHolder.getKey().longValue();
    }

    // Seller edits the product information (not the variants)
    public int update(Product p) {
        String sql = "update products set category_id = ?, name = ?, description = ?, thumbnail_url = ? "
                + "where product_id = ? and deleted_at is null";
        return jdbc.update(sql, p.getCategoryId(), p.getName(), p.getDescription(), p.getThumbnailUrl(),
                p.getProductId());
    }

    // Soft delete: the row stays (old orders still point to it), it is only hidden
    public int softDelete(Long productId) {
        String sql = "update products set deleted_at = now() where product_id = ? and deleted_at is null";
        return jdbc.update(sql, productId);
    }

    // Admin review list: products of every store, newest first, optionally only one status. Deleted ones are left out.
    public List<Product> findAllForAdmin(String status) {
        if (status == null) {
            String sql = "select * from products where deleted_at is null order by created_at desc, product_id desc";
            return jdbc.query(sql, new ProductRowMapper());
        }
        String sql = "select * from products where deleted_at is null and status = ? "
                + "order by created_at desc, product_id desc";
        return jdbc.query(sql, new ProductRowMapper(), status);
    }

    // Change the review status only if it is still "from": when two admins click at the same time,
    // the second UPDATE finds a different status, changes 0 rows and the service answers 409
    public int updateStatus(Long productId, String from, String to) {
        String sql = "update products set status = ? where product_id = ? and status = ? and deleted_at is null";
        return jdbc.update(sql, to, productId, from);
    }

    // Seller's own product list: every status (PENDING, APPROVED, REJECTED, HIDDEN), but not deleted ones
    public List<Product> findByStoreIdForSeller(Long storeId) {
        String sql = "select * from products where store_id = ? and deleted_at is null "
                + "order by created_at desc, product_id desc";
        return jdbc.query(sql, new ProductRowMapper(), storeId);
    }

    // Same as findById, but also LOCKS the product row until the transaction ends (SELECT ... FOR UPDATE).
    // A second request on the same product waits here, so two seller actions cannot run at the same time
    public Product findByIdForUpdate(Long productId) {
        String sql = "select * from products where product_id = ? and deleted_at is null for update";
        List<Product> products = jdbc.query(sql, new ProductRowMapper(), productId);
        if (products.isEmpty()) {
            return null;
        }
        return products.get(0);
    }

    // For order history: also returns products that were soft-deleted later
    public Product findByIdIncludeDeleted(Long productId) {
        String sql = "select * from products where product_id = ?";
        List<Product> products = jdbc.query(sql, new ProductRowMapper(), productId);
        if (products.isEmpty()) {
            return null;
        }
        return products.get(0);
    }


}
