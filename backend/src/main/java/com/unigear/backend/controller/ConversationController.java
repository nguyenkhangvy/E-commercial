package com.unigear.backend.controller;

import com.unigear.backend.dto.request.OpenConversationRequest;
import com.unigear.backend.dto.request.SendMessageRequest;
import com.unigear.backend.dto.response.ConversationResponse;
import com.unigear.backend.dto.response.MessageResponse;
import com.unigear.backend.service.ConversationService;
import com.unigear.backend.service.ConversationService.Participant;
import com.unigear.backend.service.ConversationService.SendResult;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Customer <-> Shop chat (text only). The caller is identified from the session, never from the request. */
@RestController
@RequestMapping("/api/v1/conversations")
public class ConversationController {
    private final ConversationService service;

    public ConversationController(ConversationService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<ConversationResponse>> list(HttpSession session) {
        return ResponseEntity.ok(service.list(service.participant(session)));
    }

    @PostMapping
    public ResponseEntity<ConversationResponse> open(@Valid @RequestBody OpenConversationRequest req, HttpSession session) {
        return ResponseEntity.ok(service.open(service.participant(session), req.getStoreId()));
    }

    @GetMapping("/{id}/messages")
    public ResponseEntity<List<MessageResponse>> messages(@PathVariable("id") Long id,
                                                          @RequestParam(name = "afterId", required = false) Long afterId,
                                                          @RequestParam(name = "beforeId", required = false) Long beforeId,
                                                          @RequestParam(name = "limit", required = false) Integer limit,
                                                          HttpSession session) {
        return ResponseEntity.ok(service.messages(service.participant(session), id, afterId, beforeId, limit));
    }

    @PostMapping("/{id}/messages")
    public ResponseEntity<MessageResponse> send(@PathVariable("id") Long id,
                                                @Valid @RequestBody SendMessageRequest req, HttpSession session) {
        SendResult r = service.send(service.participant(session), id, req.getContent(), req.getClientMessageId());
        // 201 = saved now, 200 = this clientMessageId was already saved (a retry)
        return ResponseEntity.status(r.created() ? HttpStatus.CREATED : HttpStatus.OK).body(r.message());
    }
}
