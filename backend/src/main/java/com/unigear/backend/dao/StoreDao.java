package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.StoreRowMapper;
import com.unigear.backend.model.Store;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class StoreDao {
    private final JdbcTemplate jdbc;

    public StoreDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Store findById(Long storeId) {
        String sql = "select * from stores where store_id = ?";
        List<Store> list = jdbc.query(sql, new StoreRowMapper(), storeId);
        if(list.isEmpty()){
            return null;
        }
        return list.get(0);
    }

    public List<Store> search(String keyword) {
        StringBuilder sql = new StringBuilder("select * from stores where status = 'ACTIVE' ");

        if (keyword != null && !keyword.isBlank()) {
            sql.append(" and name like ?");
            return jdbc.query(sql.toString(), new StoreRowMapper(), "%" + keyword + "%");
        }

        return jdbc.query(sql.toString(), new StoreRowMapper());
    }

    public Store findByOwnerId(Long ownerId){
        String sql = "select * from stores where owner_id = ?";
        List<Store> list = jdbc.query(sql, new StoreRowMapper(), ownerId);
       if(list.isEmpty()){
           return null;
       }
       return list.get(0);
    }

    public List<Store> findByStatus(String status){
        String sql = "select * from stores where status = ? order by store_id desc";
        return jdbc.query(sql, new StoreRowMapper(), status);
    }

    public List<Store> findAll() {
        String sql = "select * from stores order by store_id desc";
        return jdbc.query(sql, new StoreRowMapper());
    }

    public int updateStatus(Long storeId, String status) {
        String sql = "update stores set status = ? where store_id = ?";
        return jdbc.update(sql, status, storeId);
    }
}
