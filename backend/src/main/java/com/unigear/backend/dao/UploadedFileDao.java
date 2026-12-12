package com.unigear.backend.dao;

import com.unigear.backend.model.UploadedFile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.util.List;

@Repository
public class UploadedFileDao {
    private static final RowMapper<UploadedFile> MAPPER = (rs, rowNum) -> new UploadedFile(
            rs.getLong("file_id"), rs.getLong("owner_id"), rs.getString("file_name"), rs.getString("content_type"),
            rs.getInt("size_bytes"), rs.getInt("width"), rs.getInt("height"),
            rs.getTimestamp("created_at").toLocalDateTime());

    private final JdbcTemplate jdbc;

    public UploadedFileDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Long insert(UploadedFile f) {
        String sql = "insert into uploaded_files(owner_id, file_name, content_type, size_bytes, width, height) "
                + "values (?,?,?,?,?,?)";
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, PreparedStatement.RETURN_GENERATED_KEYS);
            ps.setLong(1, f.getOwnerId());
            ps.setString(2, f.getFileName());
            ps.setString(3, f.getContentType());
            ps.setInt(4, f.getSizeBytes());
            ps.setInt(5, f.getWidth());
            ps.setInt(6, f.getHeight());
            return ps;
        }, keyHolder);
        return keyHolder.getKey().longValue();
    }

    public UploadedFile findById(Long fileId) {
        List<UploadedFile> list = jdbc.query("select * from uploaded_files where file_id = ?", MAPPER, fileId);
        return list.isEmpty() ? null : list.get(0);
    }

    public UploadedFile findByFileName(String fileName) {
        List<UploadedFile> list = jdbc.query("select * from uploaded_files where file_name = ?", MAPPER, fileName);
        return list.isEmpty() ? null : list.get(0);
    }

    // The seller's own images, newest first (storage management screen)
    public List<UploadedFile> findByOwnerId(Long ownerId) {
        String sql = "select * from uploaded_files where owner_id = ? order by created_at desc, file_id desc";
        return jdbc.query(sql, MAPPER, ownerId);
    }

    // Is this URL the thumbnail of a product or the image of a variant? Deleted ones count too,
    // because order history still shows the picture of what was bought.
    public boolean isUsed(String url) {
        String sql = "select (select count(*) from products where thumbnail_url = ?) "
                + "+ (select count(*) from product_variants where image_url = ?)";
        Long count = jdbc.queryForObject(sql, Long.class, url, url);
        return count != null && count > 0;
    }

    public int delete(Long fileId) {
        return jdbc.update("delete from uploaded_files where file_id = ?", fileId);
    }
}
