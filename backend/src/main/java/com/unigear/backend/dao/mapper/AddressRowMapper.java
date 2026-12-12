package com.unigear.backend.dao.mapper;

import com.unigear.backend.model.Address;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.sql.SQLException;

public class AddressRowMapper implements RowMapper<Address> {
    @Override
    public Address mapRow(ResultSet rs, int rowNum) throws SQLException {
        Address a = new Address();
        a.setAddressId(rs.getLong("address_id"));
        a.setUserId(rs.getLong("user_id"));
        a.setProvince(rs.getString("province"));
        a.setDistrict(rs.getString("district"));
        a.setWard(rs.getString("ward"));
        a.setDetail(rs.getString("detail"));
        a.setIsDefault(rs.getBoolean("is_default"));
        return a;
    }
}
