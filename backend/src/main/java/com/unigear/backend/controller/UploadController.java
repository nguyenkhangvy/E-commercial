package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.response.UploadResponse;
import com.unigear.backend.service.UploadService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/** Sellers upload product images, list them and delete the ones no product uses. */
@RestController
@RequestMapping("/api/v1/uploads/images")
public class UploadController {
    private static final String SELLER = "SELLER";
    private final UploadService uploadService;

    public UploadController(UploadService uploadService) {
        this.uploadService = uploadService;
    }

    // multipart/form-data with the image in the "file" field -> 201 with the URL to use in a product
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<UploadResponse> upload(@RequestParam("file") MultipartFile file, HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.status(HttpStatus.CREATED).body(uploadService.storeImage(sellerId, file));
    }

    @GetMapping
    public ResponseEntity<List<UploadResponse>> myImages(HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        return ResponseEntity.ok(uploadService.listMine(sellerId));
    }

    @DeleteMapping("/{fileId}")
    public ResponseEntity<Void> delete(@PathVariable("fileId") Long fileId, HttpSession session) {
        Long sellerId = AuthHelper.requireRole(session, SELLER);
        uploadService.delete(sellerId, fileId);
        return ResponseEntity.noContent().build();
    }
}
