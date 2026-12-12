package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.service.InsightService;
import com.unigear.backend.service.MailService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Ratings, the admin ledger, the audit trail and the email template previews. */
@RestController
@RequestMapping("/api/v1")
public class InsightController {
    private final InsightService insightService;
    private final MailService mailService;

    public InsightController(InsightService insightService, MailService mailService) {
        this.insightService = insightService;
        this.mailService = mailService;
    }

    // Body {"stars": 5, "comment": "..."}; only the buyer, only after delivery, once per order line
    @PostMapping("/order-items/{id}/review")
    public ResponseEntity<Void> rate(@PathVariable("id") Long id, @RequestBody Map<String, Object> body,
                                     HttpSession session) {
        Long customerId = AuthHelper.requireRole(session, "CUSTOMER");
        Object stars = body.get("stars");
        insightService.rate(customerId, id, stars instanceof Number n ? n.intValue() : null,
                body.get("comment") == null ? null : String.valueOf(body.get("comment")));
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @GetMapping("/products/{id}/reviews")
    public ResponseEntity<List<Map<String, Object>>> reviews(@PathVariable("id") Long id) {
        return ResponseEntity.ok(insightService.reviewsOfProduct(id));
    }

    @GetMapping("/products/ratings")
    public ResponseEntity<List<Map<String, Object>>> ratings() {
        return ResponseEntity.ok(insightService.ratingSummary());
    }

    @GetMapping("/admin/wallet-transactions")
    public ResponseEntity<List<Map<String, Object>>> ledger(HttpSession session) {
        AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.ok(insightService.ledger());
    }

    @GetMapping("/admin/audit")
    public ResponseEntity<List<Map<String, Object>>> audit(HttpSession session) {
        AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.ok(insightService.auditTrail());
    }

    @GetMapping("/admin/mail-templates")
    public ResponseEntity<List<Map<String, String>>> mailTemplates(HttpSession session) {
        AuthHelper.requireRole(session, "ADMIN");
        return ResponseEntity.ok(mailService.previews());
    }
}
