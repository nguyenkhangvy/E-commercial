package com.unigear.backend.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ChatMessage(
        @NotBlank @Pattern(regexp = "user|assistant", message = "Vai trò tin nhắn không hợp lệ") String role,
        @NotBlank(message = "Tin nhắn không được để trống") @Size(max = 2000, message = "Tin nhắn tối đa 2000 ký tự") String content) {
}
