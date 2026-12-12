package com.unigear.backend.config;

import com.unigear.backend.service.OrderService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

import java.time.LocalDateTime;

/**
 * Automated process: an order that the shop has not confirmed within N hours (default 48) is cancelled by the
 * system, the customer gets the money back and the stock returns, exactly like a manual cancel.
 * Runs every 10 minutes by default; both numbers can be changed with properties / environment variables.
 */
@Slf4j
@Configuration
@EnableScheduling
public class OrderAutoCancelJob {
    private final OrderService orderService;
    private final long afterHours;

    public OrderAutoCancelJob(OrderService orderService,
                              @Value("${orders.auto-cancel.after-hours:48}") long afterHours) {
        this.orderService = orderService;
        this.afterHours = afterHours;
    }

    @Scheduled(initialDelayString = "${orders.auto-cancel.initial-delay-ms:60000}",
               fixedDelayString = "${orders.auto-cancel.check-every-ms:600000}")
    public void cancelOrdersNotConfirmedInTime() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(afterHours);
        int cancelled = 0;
        // One transaction per order (through the service proxy): one failure does not undo the others
        for (Long orderId : orderService.findPendingOrderIdsCreatedBefore(cutoff)) {
            try {
                if (orderService.autoCancel(orderId, "Shop did not confirm within " + afterHours + " hours")) {
                    cancelled++;
                }
            } catch (RuntimeException e) {
                log.warn("Auto-cancel of order {} failed: {}", orderId, e.getMessage());
            }
        }
        if (cancelled > 0) {
            log.info("Auto-cancelled {} order(s) not confirmed within {} hours", cancelled, afterHours);
        }
    }
}
