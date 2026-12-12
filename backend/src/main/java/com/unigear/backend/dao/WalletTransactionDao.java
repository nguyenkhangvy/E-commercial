package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.WalletTransactionRowMapper;
import com.unigear.backend.model.WalletTransaction;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class WalletTransactionDao {
    private final JdbcTemplate jdbc;

    public WalletTransactionDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Write one line into the wallet history (created_at is set by MySQL)
    public int insert(WalletTransaction t) {
        String sql = "insert into wallet_transactions(user_id, order_id, amount, type) values (?,?,?,?)";
        return jdbc.update(sql, t.getUserId(), t.getOrderId(), t.getAmount(), t.getType());
    }

    // Wallet history of one user, newest first
    public List<WalletTransaction> findByUserId(Long userId) {
        String sql = "select * from wallet_transactions where user_id = ? "
                + "order by created_at desc, transaction_id desc";
        return jdbc.query(sql, new WalletTransactionRowMapper(), userId);
    }
}
