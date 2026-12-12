package com.unigear.backend.service;

import com.unigear.backend.dao.UserDao;
import com.unigear.backend.dao.WalletTransactionDao;
import com.unigear.backend.dto.response.WalletResponse;
import com.unigear.backend.dto.response.WalletTransactionResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.User;
import com.unigear.backend.model.WalletTransaction;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
public class WalletService {
    private static final String ADMIN_ADJUST = "ADMIN_ADJUST";

    private final UserDao userDao;
    private final WalletTransactionDao walletTransactionDao;

    public WalletService(UserDao userDao, WalletTransactionDao walletTransactionDao) {
        this.userDao = userDao;
        this.walletTransactionDao = walletTransactionDao;
    }

    // Balance + history of one user (used by the user him/herself and by the admin)
    public WalletResponse getWallet(Long userId) {
        User user = userDao.findById(userId);
        if (user == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "User not found");
        }

        List<WalletTransactionResponse> history = new ArrayList<>();
        for (WalletTransaction t : walletTransactionDao.findByUserId(userId)) {
            history.add(toResponse(t));
        }

        WalletResponse res = new WalletResponse();
        res.setUserId(userId);
        res.setBalance(user.getBalance());
        res.setTransactions(history);
        return res;
    }

    // Admin adds money (amount > 0) or takes money (amount < 0) from a user's wallet.
    // @Transactional: the balance update and the history line are saved together or not at all
    @Transactional
    public WalletResponse adminAdjust(Long userId, BigDecimal amount) {
        if (amount.signum() == 0) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Amount must not be 0");
        }
        User user = userDao.findById(userId);
        if (user == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "User not found");
        }

        if (amount.signum() > 0) {
            userDao.increaseBalance(userId, amount);
        } else {
            // decreaseBalance needs a positive number: -200000 -> 200000
            int updated = userDao.decreaseBalance(userId, amount.negate());
            if (updated == 0) {
                throw new AppException(HttpStatus.BAD_REQUEST,
                        "Balance is not enough. Current balance is " + user.getBalance());
            }
        }

        WalletTransaction t = new WalletTransaction();
        t.setUserId(userId);
        t.setOrderId(null);              // an adjustment is not linked to any order
        t.setAmount(amount);             // keep the sign: + money in, - money out
        t.setType(ADMIN_ADJUST);
        walletTransactionDao.insert(t);

        return getWallet(userId);
    }

    private WalletTransactionResponse toResponse(WalletTransaction t) {
        WalletTransactionResponse r = new WalletTransactionResponse();
        r.setTransactionId(t.getTransactionId());
        r.setOrderId(t.getOrderId());
        r.setAmount(t.getAmount());
        r.setType(t.getType());
        r.setCreatedAt(t.getCreatedAt());
        return r;
    }
}
