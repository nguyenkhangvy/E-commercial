package com.unigear.backend.chat;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChatRateLimiterTest {

    @Test
    void allowsTenMessagesPerMinuteThenBlocks() {
        ChatRateLimiter limiter = new ChatRateLimiter();
        for (int i = 1; i <= 10; i++) {
            assertTrue(limiter.tryAcquire("1.2.3.4"), "message " + i + " should pass");
        }
        assertFalse(limiter.tryAcquire("1.2.3.4"), "11th message in the same minute must be blocked");
    }

    @Test
    void eachIpHasItsOwnLimit() {
        ChatRateLimiter limiter = new ChatRateLimiter();
        for (int i = 0; i < 10; i++) {
            limiter.tryAcquire("1.2.3.4");
        }
        assertTrue(limiter.tryAcquire("5.6.7.8"), "another IP is not affected");
    }
}
