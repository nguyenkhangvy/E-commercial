package com.unigear.backend.dao.mapper;

import com.unigear.backend.model.WalletTransaction;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;

public class WalletTransactionRowMapper implements RowMapper<WalletTransaction> {

    @Override
    public WalletTransaction mapRow(ResultSet rs, int rowNum) throws SQLException {
        WalletTransaction t = new WalletTransaction();
        t.setTransactionId(rs.getLong("transaction_id"));
        t.setUserId(rs.getLong("user_id"));

        // order_id can be NULL (ADMIN_ADJUST has no order). getLong() would turn NULL into 0,
        // so we read it as an Object first and only convert when it is not null
        Object orderId = rs.getObject("order_id");
        if (orderId != null) {
            t.setOrderId(rs.getLong("order_id"));
        }

        t.setAmount(rs.getBigDecimal("amount"));
        t.setType(rs.getString("type"));

        Timestamp created = rs.getTimestamp("created_at");
        if (created != null) {
            t.setCreatedAt(created.toLocalDateTime());
        }
        return t;
    }
}
