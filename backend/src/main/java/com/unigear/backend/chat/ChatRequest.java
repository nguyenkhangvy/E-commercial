package com.unigear.backend.chat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

// Frontend sends the whole conversation each time (stateless, no DB needed yet)
public record ChatRequest(@NotEmpty(message = "Chưa có tin nhắn") @Size(max = 30, message = "Cuộc trò chuyện quá dài, hãy tải lại trang") List<@Valid ChatMessage> messages) {
}
