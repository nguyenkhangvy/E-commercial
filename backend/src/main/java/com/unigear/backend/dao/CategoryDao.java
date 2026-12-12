package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.CategoryRowMapper;
import com.unigear.backend.model.Category;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;

@Repository
public class CategoryDao{
    private final JdbcTemplate jdbc;

    public CategoryDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Category findById(Long id) {
        String sql = "select * from categories where category_id = ?";
        List<Category> categories = jdbc.query(sql, new CategoryRowMapper(), id);
        if (categories.isEmpty()) {
            return null;
        }
        return categories.get(0);
    }

    public List<Category> findAll() {
        String sql = "select * from categories order by name";
        return jdbc.query(sql, new CategoryRowMapper());
    }

    public int insert(String name) {
        String sql = "insert into categories (name) values (?)";
        return jdbc.update(sql, name);
    }

    public int update(Long id, String name) {
        String sql = "update categories set name = ? where category_id = ?";
        return jdbc.update(sql, name, id);
    }

    public int delete(Long id) {
        String sql = "delete from categories where category_id = ?";
        return jdbc.update(sql, id);
    }

    // Case-insensitive duplicate check (excludeId lets an update keep its own name)
    public boolean existsByName(String name, Long excludeId) {
        String sql = "select count(*) from categories where name = ? and category_id <> ?";
        return jdbc.queryForObject(sql, Integer.class, name, excludeId == null ? -1 : excludeId) > 0;
    }

    // Counts every product, also soft-deleted ones, because the foreign key still points to the category
    public int countProducts(Long id) {
        String sql = "select count(*) from products where category_id = ?";
        return jdbc.queryForObject(sql, Integer.class, id);
    }
}
