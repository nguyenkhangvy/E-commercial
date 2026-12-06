package com.unigear.backend.dao.mapper;


import com.unigear.backend.model.Store;
import org.springframework.jdbc.core.RowMapper;
import java.sql.ResultSet;
import java.sql.SQLException;

public class StoreRowMapper implements RowMapper<Store> {
    @Override
    public Store mapRow(ResultSet rs, int rowNum) throws SQLException {
        Store s = new Store();
        s.setStoreId(rs.getLong("store_id"));
        s.setOwnerId(rs.getLong("owner_id"));
        s.setName(rs.getString("name"));
        s.setPhone(rs.getString("phone"));
        s.setStoreAddress(rs.getString("store_address"));
        s.setLogoUrl(rs.getString("logo_url"));
        s.setStatus(rs.getString("status"));
        return s;
    }

}
