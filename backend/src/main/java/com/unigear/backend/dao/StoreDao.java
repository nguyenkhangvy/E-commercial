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

    // New shop row (seller sign-up or admin); status PENDING waits for admin approval
    public int insert(Long ownerId, String name, String phone, String address, String status) {
        String sql = "insert into stores(owner_id, name, phone, store_address, status) values (?,?,?,?,?)";
        return jdbc.update(sql, ownerId, name, phone, address, status);
    }

    public int updateProfile(Long storeId, String name, String phone, String address) {
        String sql = "update stores set name = ?, phone = ?, store_address = ? where store_id = ?";
        return jdbc.update(sql, name, phone, address, storeId);
    }
}
