package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.ComplaintRequest;
import com.unigear.backend.dto.request.ResolveComplaintRequest;
import com.unigear.backend.dto.response.ChatViewLogResponse;
import com.unigear.backend.dto.response.ComplaintConversationResponse;
import com.unigear.backend.dto.response.ComplaintResponse;
import com.unigear.backend.service.ComplaintService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Complaints: customers send and see their own; admins list, resolve and read the related chat (audited). */
@RestController
@RequestMapping("/api/v1")
public class ComplaintController {
    private final ComplaintService service;

    public ComplaintController(ComplaintService service) {
        this.service = service;
    }

    // ---------- Customer ----------

    @PostMapping("/complaints")
    public ResponseEntity<ComplaintResponse> create(@Valid @RequestBody ComplaintRequest req, HttpSession session) {
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(userId, req));
    }

    @GetMapping("/complaints")
    public ResponseEntity<List<ComplaintResponse>> mine(HttpSession session) {
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        return ResponseEntity.ok(service.mine(userId));
    }

    @GetMapping("/complaints/{id}")
    public ResponseEntity<ComplaintResponse> getMine(@PathVariable("id") Long id, HttpSession session) {
        Long userId = AuthHelper.requireRole(session, "CUSTOMER");
        return ResponseEntity.ok(service.getMine(userId, id));
    }

    // ---------- Admin ----------

    @GetMapping("/admin/complaints")
    public ResponseEntity<List<ComplaintResponse>> adminList(@RequestParam(name = "status", required = false) String status,
                                                             HttpSession session) {
        AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.ok(service.adminList(status));
    }

    @PostMapping("/admin/complaints/{id}/resolve")
    public ResponseEntity<ComplaintResponse> resolve(@PathVariable("id") Long id,
                                                     @Valid @RequestBody ResolveComplaintRequest req, HttpSession session) {
        Long adminId = AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.ok(service.resolve(adminId, id, req));
    }

    @GetMapping("/admin/complaints/{id}/conversation")
    public ResponseEntity<ComplaintConversationResponse> conversation(@PathVariable("id") Long id, HttpSession session) {
        Long adminId = AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.ok(service.conversation(adminId, id));
    }

    @GetMapping("/admin/complaints/{id}/conversation/views")
    public ResponseEntity<List<ChatViewLogResponse>> chatViews(@PathVariable("id") Long id, HttpSession session) {
        AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.ok(service.chatViews(id));
    }
}
