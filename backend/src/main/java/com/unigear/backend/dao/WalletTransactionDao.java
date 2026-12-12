package com.unigear.backend.dao;

import com.unigear.backend.model.WalletTransaction;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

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
}
