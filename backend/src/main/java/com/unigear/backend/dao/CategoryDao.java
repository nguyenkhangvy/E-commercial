package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.CategoryRowMapper;
import com.unigear.backend.model.Category;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;

@Repository
public class CategoryDao extends JdbcTemplate {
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
}
