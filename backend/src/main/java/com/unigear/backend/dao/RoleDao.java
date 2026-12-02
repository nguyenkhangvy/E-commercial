package com.unigear.backend.dao;

import com.unigear.backend.dao.mapper.RoleRowMapper;
import com.unigear.backend.model.Role;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class RoleDao {
    private final JdbcTemplate jdbc;

    public RoleDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Role findByCode(String code){
        String sql = "select * from roles r where r.code = ?";
        List<Role> list = jdbc.query(sql, new RoleRowMapper(), code);
        if(list.isEmpty())
            return null;

        return list.get(0);
    }

    public Role findById(int roleId){
        String sql = "select * from roles r where r.role_id = ?";
        List<Role> list = jdbc.query(sql, new RoleRowMapper(), roleId);
        if(list.isEmpty()){
            return null;
        }
        return list.get(0);
    }

    public List<Role> findAll() {
        String sql = "select * from roles";
        return jdbc.query(sql, new RoleRowMapper());
    }
}
