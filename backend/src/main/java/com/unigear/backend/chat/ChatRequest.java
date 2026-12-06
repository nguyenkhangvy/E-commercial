package com.unigear.backend.chat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

// Frontend sends the whole conversation each time (stateless, no DB needed yet)
public record ChatRequest(@NotEmpty @Size(max = 30) List<@Valid ChatMessage> messages) {
}
