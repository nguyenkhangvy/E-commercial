package com.unigear.backend.chat;

import io.github.bucket4j.Bucket;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limits chatbot calls per client IP so nobody can spam the paid AI API.
 * Token-bucket from Bucket4j (https://bucket4j.com/8.23.0/toc.html, section 2.1 "Basic usage"):
 * each IP gets a bucket of 10 tokens, refilled at 10 tokens per minute; one message costs one token.
 */
@Component
public class ChatRateLimiter {
    private static final int MESSAGES_PER_MINUTE = 10;
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    public boolean tryAcquire(String clientIp) {
        Bucket bucket = buckets.computeIfAbsent(clientIp, ip -> Bucket.builder()
                .addLimit(limit -> limit.capacity(MESSAGES_PER_MINUTE)
                        .refillGreedy(MESSAGES_PER_MINUTE, Duration.ofMinutes(1)))
                .build());
        return bucket.tryConsume(1);
    }
}
