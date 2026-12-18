package com.unigear.backend.controller;

import com.unigear.backend.config.AuthHelper;
import com.unigear.backend.dto.request.WalletAdjustRequest;
import com.unigear.backend.dto.response.WalletResponse;
import com.unigear.backend.service.InsightService;
import com.unigear.backend.service.WalletService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class WalletController {
    private static final String ADMIN = "ADMIN";
    private final WalletService walletService;
    private final InsightService insightService;

    public WalletController(WalletService walletService, InsightService insightService) {
        this.insightService = insightService;
        this.walletService = walletService;
    }

    // Any logged-in user (customer, seller, admin) sees his/her own wallet
    @GetMapping("/wallet")
    public ResponseEntity<WalletResponse> myWallet(HttpSession session) {
        Long userId = AuthHelper.requireUserId(session);
        return ResponseEntity.ok(walletService.getWallet(userId));
    }

    // Admin: see the wallet of any user
    @GetMapping("/admin/users/{id}/wallet")
    public ResponseEntity<WalletResponse> userWallet(@PathVariable("id") Long id, HttpSession session) {
        AuthHelper.requireRole(session, ADMIN);
        return ResponseEntity.ok(walletService.getWallet(id));
    }

    // Admin: create an ADMIN_ADJUST line = add or take money. 201 because a new history line is created
    @PostMapping("/admin/users/{id}/wallet-transactions")
    public ResponseEntity<WalletResponse> adjust(@PathVariable("id") Long id,
                                                 @Valid @RequestBody WalletAdjustRequest req,
                                                 HttpSession session) {
        Long adminId = AuthHelper.requireRole(session, ADMIN);
        WalletResponse result = walletService.adminAdjust(id, req.getAmount());
        String reason = req.getReason() == null || req.getReason().isBlank() ? "" : " • " + req.getReason().trim();
        insightService.audit(adminId, "WALLET_ADJUST", "USER-" + id, req.getAmount().toPlainString() + reason);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }
}
