package com.unigear.backend.service;

import com.unigear.backend.dao.InsightDao;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/**
 * Email notifications from templates. Sending never breaks the action that triggered it: a mail error is only
 * logged. With MAIL_USERNAME empty, nothing is sent and the message is written to the log instead.
 */
@Slf4j
@Service
public class MailService {
    public static final Map<String, String[]> TEMPLATES = Map.of(
            "ORDER_PLACED", new String[]{"UniGear: đã nhận đơn UG%s",
                    "Cảm ơn bạn đã mua hàng. Đơn UG%s đã được thanh toán bằng ví UniGear và đang chờ shop xác nhận."},
            "STORE_APPROVED", new String[]{"UniGear: shop %s đã được duyệt",
                    "Chúc mừng! Shop %s đã được duyệt và có thể bắt đầu bán hàng trên UniGear."},
            "STORE_REJECTED", new String[]{"UniGear: hồ sơ shop %s cần bổ sung",
                    "Hồ sơ shop %s chưa được duyệt. Vui lòng cập nhật thông tin cửa hàng và gửi lại."});

    private final ObjectProvider<JavaMailSender> sender;
    private final InsightDao dao;
    private final String from;

    public MailService(ObjectProvider<JavaMailSender> sender, InsightDao dao,
                       @Value("${spring.mail.username:}") String from) {
        this.sender = sender;
        this.dao = dao;
        this.from = from;
    }

    public void orderPlaced(Long customerId, Long orderId) {
        send(dao.findEmail(customerId), "ORDER_PLACED", String.valueOf(orderId), "");
    }

    // reason: what the seller has to fix (null = none), added under the template text
    public void storeDecision(Long storeId, String storeName, boolean approved, String reason) {
        send(dao.findStoreOwnerEmail(storeId), approved ? "STORE_APPROVED" : "STORE_REJECTED", storeName,
                approved || reason == null ? "" : "\nLý do: " + reason);
    }

    // Previews for the admin screen
    public List<Map<String, String>> previews() {
        return TEMPLATES.entrySet().stream().sorted(Map.Entry.comparingByKey())
                .map(e -> Map.of("code", e.getKey(), "subject", e.getValue()[0].formatted("…"),
                        "body", e.getValue()[1].formatted("…")))
                .toList();
    }

    private void send(String to, String code, String value, String extra) {
        String[] t = TEMPLATES.get(code);
        String subject = t[0].formatted(value), body = t[1].formatted(value) + extra;
        JavaMailSender mail = sender.getIfAvailable();
        if (to == null || from.isBlank() || mail == null) {
            log.info("Email not configured, would send to {}: {}", to, subject);
            return;
        }
        try {
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(from);
            m.setTo(to);
            m.setSubject(subject);
            m.setText(body);
            mail.send(m);
            log.info("Email sent to {}: {}", to, subject);
        } catch (RuntimeException e) {
            log.warn("Email to {} failed: {}", to, e.getMessage());
        }
    }
}
