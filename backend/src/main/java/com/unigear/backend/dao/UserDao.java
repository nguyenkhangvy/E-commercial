package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.UserRowMapper;
import com.unigear.backend.dto.request.PageQuery;
import com.unigear.backend.dto.request.UserFilter;
import com.unigear.backend.model.User;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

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

    // Fields the admin user list may sort by, and the SQL behind each one (whitelist)
    public static final Map<String, String> SORT_COLUMNS = Map.of(
            "id", "u.user_id",
            "name", "u.full_name",
            "email", "u.email",
            "balance", "u.balance");

    // One page of the admin user list
    public List<User> searchPage(UserFilter f, PageQuery page) {
        StringBuilder sql = new StringBuilder("select u.* ");
        List<Object> params = new ArrayList<>();
        appendSearchFromWhere(sql, params, f);
        sql.append(page.orderBy(SORT_COLUMNS, "u.user_id", "u.user_id"));
        sql.append(" limit ? offset ?");
        params.add(page.getSize());
        params.add(page.offset());
        return jdbc.query(sql.toString(), new UserRowMapper(), params.toArray());
    }

    public long countSearch(UserFilter f) {
        StringBuilder sql = new StringBuilder("select count(*) ");
        List<Object> params = new ArrayList<>();
        appendSearchFromWhere(sql, params, f);
        Long count = jdbc.queryForObject(sql.toString(), Long.class, params.toArray());
        return count == null ? 0 : count;
    }

    // FROM + WHERE shared by the page and the count query; every value is a "?" parameter
    private void appendSearchFromWhere(StringBuilder sql, List<Object> params, UserFilter f) {
        sql.append("from users u join roles r on r.role_id = u.role_id where 1 = 1");
        if (f.getQ() != null && !f.getQ().isBlank()) {
            String like = "%" + f.getQ().trim() + "%";
            sql.append(" and (u.email like ? or u.full_name like ? or u.phone like ?)");
            params.add(like);
            params.add(like);
            params.add(like);
        }
        if (f.getRole() != null) {
            sql.append(" and r.code = ?");
            params.add(f.getRole());
        }
        if (f.getStatus() != null) {
            sql.append(" and u.status = ?");
            params.add(f.getStatus());
        }
        if (f.getMinBalance() != null) {
            sql.append(" and u.balance >= ?");
            params.add(f.getMinBalance());
        }
        if (f.getMaxBalance() != null) {
            sql.append(" and u.balance <= ?");
            params.add(f.getMaxBalance());
        }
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

    public int updateRole(Long userId, int roleId) {
        return jdbc.update("update users set role_id = ? where user_id = ?", roleId, userId);
    }
}
