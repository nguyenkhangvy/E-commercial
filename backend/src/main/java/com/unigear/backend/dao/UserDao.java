package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.UserRowMapper;
import com.unigear.backend.model.User;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;

@Repository
public class UserDao {

    private final JdbcTemplate jdbc;

    public UserDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public User findByEmail(String email) {
        String sql = "select * from users where email = ?";
        List<User> list = jdbc.query(sql, new UserRowMapper(), email);
        if (list.isEmpty()) {
            return null;
        }
        return list.get(0);
    }

    public User findById(Long userId) {
        String sql = "select * from users where user_id = ?";
        List<User> list = jdbc.query(sql, new UserRowMapper(), userId);
        if (list.isEmpty()) {
            return null;
        }
        return list.get(0);
    }

    // Same as findById, but also LOCKS this user row until the transaction ends.
    // Another transaction that calls this for the same user must wait here.
    // Only works inside a @Transactional method (the lock is released at commit/rollback).
    public User findByIdForUpdate(Long userId) {
        String sql = "select * from users where user_id = ? for update";
        List<User> list = jdbc.query(sql, new UserRowMapper(), userId);
        if (list.isEmpty()) {
            return null;
        }
        return list.get(0);
    }

    public List<User> findAll() {
        String sql = "select * from users";
        return jdbc.query(sql, new UserRowMapper());
    }

    public int updateStatus(Long userId, String status){
        String sql = "update users set status = ? where user_id = ?";
        return jdbc.update(sql, status, userId);
    }

    public int insert(User u) {
        String sql = "insert into users (role_id, email, password, full_name, phone) values (?,?,?,?,?)";
        return jdbc.update(sql, u.getRoleId(), u.getEmail(), u.getPassword(), u.getFullName(), u.getPhone());
    }

    // Take money out of the wallet. "balance >= ?" makes sure balance never goes below 0:
    // if the user does not have enough money, no row is updated and this returns 0
    public int decreaseBalance(Long userId, BigDecimal amount) {
        String sql = "update users set balance = balance - ? where user_id = ? and balance >= ?";
        return jdbc.update(sql, amount, userId, amount);
    }

    // Put money into the wallet (refund, income, admin top-up)
    public int increaseBalance(Long userId, BigDecimal amount) {
        String sql = "update users set balance = balance + ? where user_id = ?";
        return jdbc.update(sql, amount, userId);
    }

    public int updateProfile(Long userId, String fullName, String phone) {
        String sql = "update users set full_name = ?, phone = ? where user_id = ?";
        return jdbc.update(sql, fullName, phone, userId);
    }

    // passwordHash must already be BCrypt-encoded by the service
    public int updatePassword(Long userId, String passwordHash) {
        String sql = "update users set password = ? where user_id = ?";
        return jdbc.update(sql, passwordHash, userId);
    }
}
