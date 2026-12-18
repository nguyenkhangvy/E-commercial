package com.unigear.backend.dao;


import com.unigear.backend.dao.mapper.ProductRowMapper;
import com.unigear.backend.dto.request.PageQuery;
import com.unigear.backend.dto.request.ProductFilter;
import com.unigear.backend.model.Product;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.PreparedStatementCreator;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Repository
public class ProductDao {
    private final JdbcTemplate jdbc;

    public ProductDao(JdbcTemplate jdbc){
        this.jdbc = jdbc;
    }

    public Product findById(Long productId){
        String sql = "select * from products p where p.product_id = ? and p.deleted_at is null";
        List<Product> products = jdbc.query(sql, new ProductRowMapper(), productId);
        if(products.isEmpty()){
            return null;
        }
        return products.get(0);
    }

    public List<Product> findByStoreId(Long storeId){
        // Public shop page: only products that passed Admin review
        String sql = "select * from products p where p.store_id = ? and p.status = 'APPROVED' "
                + "and p.deleted_at is null order by p.created_at desc";
        return jdbc.query(sql, new ProductRowMapper(), storeId);
    }

    public List<Product> search(String keyword, Long categoryId) {
        // Public search (customers, chatbot): only APPROVED products of ACTIVE stores.
        // Admin/Seller screens need their own query that can also list PENDING/REJECTED/HIDDEN.
        StringBuilder sql = new StringBuilder(
                "select p.* from products p join stores s on s.store_id = p.store_id "
                + "where p.deleted_at is null and p.status = 'APPROVED' and s.status = 'ACTIVE' ");
        List<Object> params = new ArrayList<>();

        if (keyword != null && !keyword.isBlank()) {
            sql.append(" AND p.name LIKE ?");
            params.add("%" + keyword + "%");
        }
        if (categoryId != null) {
            sql.append(" AND p.category_id = ?");
            params.add(categoryId);
        }
        sql.append(" ORDER BY p.created_at DESC");

        return jdbc.query(sql.toString(), new ProductRowMapper(), params.toArray());
    }

    // Fields a client may sort by, and the SQL behind each one. Only these strings ever reach ORDER BY.
    public static final Map<String, String> SORT_COLUMNS = Map.of(
            "name", "p.name",
            "price", "min_price",
            "createdAt", "p.created_at",
            "sold", "sold",        // best sellers ("Bán chạy")
            "rating", "stars");    // best rated first ("Phổ biến"); products without reviews come last

    private static final String MIN_PRICE = "(select min(v.price) from product_variants v "
            + "where v.product_id = p.product_id and v.deleted_at is null)";

    // Units bought in orders that were not cancelled, and the average review stars, of one product
    private static final String SOLD = "(select coalesce(sum(oi.quantity), 0) from order_items oi "
            + "join product_variants v on v.variant_id = oi.variant_id join orders o on o.order_id = oi.order_id "
            + "where v.product_id = p.product_id and o.status <> 'CANCELLED')";
    private static final String STARS = "(select avg(r.rating) from reviews r "
            + "join order_items oi on oi.order_item_id = r.order_item_id "
            + "join product_variants v on v.variant_id = oi.variant_id where v.product_id = p.product_id)";

    // One page of the product list: public (APPROVED products of ACTIVE stores) or admin (any status)
    public List<Product> searchPage(ProductFilter f, boolean publicOnly, PageQuery page) {
        StringBuilder sql = new StringBuilder("select p.*, " + MIN_PRICE + " as min_price, "
                + SOLD + " as sold, " + STARS + " as stars ");
        List<Object> params = new ArrayList<>();
        appendSearchFromWhere(sql, params, f, publicOnly);
        sql.append(page.orderBy(SORT_COLUMNS, "p.created_at desc, p.product_id desc", "p.product_id desc"));
        sql.append(" limit ? offset ?");
        params.add(page.getSize());
        params.add(page.offset());
        return jdbc.query(sql.toString(), new ProductRowMapper(), params.toArray());
    }

    // How many products match the same filters (for "Showing 21-40 of 156")
    public long countSearch(ProductFilter f, boolean publicOnly) {
        StringBuilder sql = new StringBuilder("select count(*) ");
        List<Object> params = new ArrayList<>();
        appendSearchFromWhere(sql, params, f, publicOnly);
        Long count = jdbc.queryForObject(sql.toString(), Long.class, params.toArray());
        return count == null ? 0 : count;
    }

    // FROM + WHERE shared by the page query and the count query, so the two always agree.
    // Every value goes in as a "?" parameter (no string concatenation of user input).
    private void appendSearchFromWhere(StringBuilder sql, List<Object> params, ProductFilter f, boolean publicOnly) {
        sql.append("from products p join stores s on s.store_id = p.store_id "
                + "join categories c on c.category_id = p.category_id where p.deleted_at is null");
        if (publicOnly) {
            sql.append(" and p.status = 'APPROVED' and s.status = 'ACTIVE'");
        } else if (f.getStatus() != null) {
            sql.append(" and p.status = ?");
            params.add(f.getStatus());
        }
        String keyword = f.keyword();
        if (keyword != null) {   // multi-field search: product name, description, category, store
            sql.append(" and (p.name like ? or p.description like ? or c.name like ? or s.name like ?)");
            String like = "%" + keyword + "%";
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
        }
        if (f.getCategoryId() != null) {
            sql.append(" and p.category_id = ?");
            params.add(f.getCategoryId());
        }
        if (f.getStoreId() != null) {
            sql.append(" and p.store_id = ?");
            params.add(f.getStoreId());
        }
        if (f.getMinPrice() != null || f.getMaxPrice() != null) {   // some live variant inside the price range
            sql.append(" and exists (select 1 from product_variants v where v.product_id = p.product_id"
                    + " and v.deleted_at is null");
            if (f.getMinPrice() != null) {
                sql.append(" and v.price >= ?");
                params.add(f.getMinPrice());
            }
            if (f.getMaxPrice() != null) {
                sql.append(" and v.price <= ?");
                params.add(f.getMaxPrice());
            }
            sql.append(")");
        }
        if (f.getInStock() != null) {
            sql.append(f.getInStock() ? " and exists" : " and not exists");
            sql.append(" (select 1 from product_variants v where v.product_id = p.product_id"
                    + " and v.deleted_at is null and v.stock > 0)");
        }
        if (f.getMinRating() != null) {   // e.g. 4 = "4 sao trở lên"
            sql.append(" and " + STARS + " >= ?");
            params.add(f.getMinRating());
        }
        if (f.getOption() != null && !f.getOption().isBlank()) {   // e.g. a color or a storage size
            sql.append(" and exists (select 1 from product_options o join product_option_values ov"
                    + " on ov.option_id = o.option_id where o.product_id = p.product_id and ov.value = ?)");
            params.add(f.getOption().trim());
        }
    }

    // Seller creates a product and gets back the new product_id (auto_increment).
    // status comes from SellerProductService: PENDING until an admin approves it
    public Long insert(Product p) {
        final String sql = "insert into products(category_id, store_id, name, description, thumbnail_url, status) "
                + "values (?,?,?,?,?,?)";
        final Product product = p;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbc.update(new PreparedStatementCreator() {
            @Override
            public PreparedStatement createPreparedStatement(Connection con) throws SQLException {
                PreparedStatement ps = con.prepareStatement(sql, PreparedStatement.RETURN_GENERATED_KEYS);
                ps.setLong(1, product.getCategoryId());
                ps.setLong(2, product.getStoreId());
                ps.setString(3, product.getName());
                ps.setString(4, product.getDescription());
                ps.setString(5, product.getThumbnailUrl());
                ps.setString(6, product.getStatus());
                return ps;
            }
        }, keyHolder);
        return keyHolder.getKey().longValue();
    }

    // Seller edits the product information (not the variants)
    public int update(Product p) {
        String sql = "update products set category_id = ?, name = ?, description = ?, thumbnail_url = ? "
                + "where product_id = ? and deleted_at is null";
        return jdbc.update(sql, p.getCategoryId(), p.getName(), p.getDescription(), p.getThumbnailUrl(),
                p.getProductId());
    }

    // Soft delete: the row stays (old orders still point to it), it is only hidden
    public int softDelete(Long productId) {
        String sql = "update products set deleted_at = now() where product_id = ? and deleted_at is null";
        return jdbc.update(sql, productId);
    }

    // Change the review status only if it is still "from": when two admins click at the same time,
    // the second UPDATE finds a different status, changes 0 rows and the service answers 409
    public int updateStatus(Long productId, String from, String to) {
        String sql = "update products set status = ? where product_id = ? and status = ? and deleted_at is null";
        return jdbc.update(sql, to, productId, from);
    }

    // Seller's own product list: every status (PENDING, APPROVED, REJECTED, HIDDEN), but not deleted ones
    public List<Product> findByStoreIdForSeller(Long storeId) {
        String sql = "select * from products where store_id = ? and deleted_at is null "
                + "order by created_at desc, product_id desc";
        return jdbc.query(sql, new ProductRowMapper(), storeId);
    }

    // Same as findById, but also LOCKS the product row until the transaction ends (SELECT ... FOR UPDATE).
    // A second request on the same product waits here, so two seller actions cannot run at the same time
    public Product findByIdForUpdate(Long productId) {
        String sql = "select * from products where product_id = ? and deleted_at is null for update";
        List<Product> products = jdbc.query(sql, new ProductRowMapper(), productId);
        if (products.isEmpty()) {
            return null;
        }
        return products.get(0);
    }

    // For order history: also returns products that were soft-deleted later
    public Product findByIdIncludeDeleted(Long productId) {
        String sql = "select * from products where product_id = ?";
        List<Product> products = jdbc.query(sql, new ProductRowMapper(), productId);
        if (products.isEmpty()) {
            return null;
        }
        return products.get(0);
    }


}
