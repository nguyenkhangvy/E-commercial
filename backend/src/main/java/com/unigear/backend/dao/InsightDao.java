package com.unigear.backend.dao;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;

/** Reviews (1-5 stars), the wallet ledger and the audit trail. Plain JdbcTemplate queries, "?" parameters only. */
@Repository
public class InsightDao {
    private final JdbcTemplate jdbc;

    public InsightDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ---------- reviews ----------

    // The order line with its order's owner and status, to check who may rate it
    public Map<String, Object> findOrderLine(Long orderItemId) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "select oi.order_item_id, o.user_id, o.status from order_items oi "
                        + "join orders o on o.order_id = oi.order_id where oi.order_item_id = ?", orderItemId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public int insertReview(Long orderItemId, int rating, String comment) {
        return jdbc.update("insert into reviews(order_item_id, rating, comment) values (?,?,?)",
                orderItemId, rating, comment);
    }

    public List<Map<String, Object>> findReviewsOfProduct(Long productId) {
        return jdbc.queryForList("select r.review_id, r.rating, r.comment, r.created_at, u.full_name as customer_name, "
                + "oi.variant_name from reviews r join order_items oi on oi.order_item_id = r.order_item_id "
                + "join orders o on o.order_id = oi.order_id join users u on u.user_id = o.user_id "
                + "join product_variants v on v.variant_id = oi.variant_id where v.product_id = ? "
                + "order by r.created_at desc", productId);
    }

    // Average stars and number of reviews per product (only products that have reviews)
    public List<Map<String, Object>> findRatingSummary() {
        return jdbc.queryForList("select v.product_id, round(avg(r.rating), 1) as stars, count(*) as ratings "
                + "from reviews r join order_items oi on oi.order_item_id = r.order_item_id "
                + "join product_variants v on v.variant_id = oi.variant_id group by v.product_id");
    }

    // ---------- ledger and audit ----------

    public List<Map<String, Object>> findLedger() {
        return jdbc.queryForList("select t.transaction_id, t.order_id, t.type, t.amount, t.created_at, t.user_id, "
                + "u.full_name, u.email from wallet_transactions t join users u on u.user_id = t.user_id "
                + "order by t.created_at desc, t.transaction_id desc limit 1000");
    }

    public void insertAudit(Long actorId, String action, String referenceId, String detail) {
        jdbc.update("insert into audit_logs(actor_id, action, reference_id, detail) values (?,?,?,?)",
                actorId, action, referenceId, detail);
    }

    public List<Map<String, Object>> findAudit() {
        return jdbc.queryForList("select a.log_id, a.action, a.reference_id, a.detail, a.created_at, u.full_name, "
                + "u.email from audit_logs a join users u on u.user_id = a.actor_id "
                + "order by a.created_at desc, a.log_id desc limit 500");
    }

    // Detail of the newest row of one action on one object, e.g. why STORE-5 was suspended; null if there is none
    public String findLastDetail(String action, String referenceId) {
        List<String> rows = jdbc.queryForList("select detail from audit_logs where action = ? and reference_id = ? "
                + "order by log_id desc limit 1", String.class, action, referenceId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public String findEmail(Long userId) {
        List<String> rows = jdbc.queryForList("select email from users where user_id = ?", String.class, userId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public String findStoreOwnerEmail(Long storeId) {
        List<String> rows = jdbc.queryForList("select u.email from stores s join users u on u.user_id = s.owner_id "
                + "where s.store_id = ?", String.class, storeId);
        return rows.isEmpty() ? null : rows.get(0);
    }
}
