package com.unigear.backend.chat;

import com.unigear.backend.exception.AppException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class ChatService {
    private static final int MAX_TOOL_ROUNDS = 5;
    private static final String SYSTEM_PROMPT = """
            Bạn là nhân viên tư vấn bán hàng của UniGear, một sàn thương mại điện tử.
            - Trả lời bằng ngôn ngữ của khách (mặc định tiếng Việt), thân thiện, ngắn gọn.
            - Chỉ tư vấn về sản phẩm của UniGear. Luôn dùng các function để tìm thông tin sản phẩm, không tự bịa sản phẩm.
            - Hiện chưa có dữ liệu giá và tồn kho: nếu khách hỏi giá hoặc còn hàng, hãy mời khách xem trang chi tiết sản phẩm, KHÔNG được đoán giá.
            - Khi khách hỏi theo tính năng (vd: "tai nghe chống ồn"), tìm theo loại ("tai nghe") rồi dùng get_product đọc mô tả để chọn sản phẩm phù hợp.
            - Nếu tìm không ra, thử lại một lần với từ khoá ngắn hơn; vẫn không có thì nói thật và gợi ý khách từ khoá khác.
            - Không hỗ trợ đặt hàng qua chat; hướng dẫn khách thêm sản phẩm vào giỏ trên website.
            """;

    private final ChatTools tools;
    private final JsonMapper json;
    private final RestClient http;
    private final String apiKey;
    private final String model;

    public ChatService(ChatTools tools, JsonMapper json,
                       @Value("${OPENAI_API_KEY:}") String apiKey,
                       @Value("${OPENAI_MODEL:gpt-4o-mini}") String model,
                       // Any OpenAI-compatible API works, e.g. Gemini:
                       // https://generativelanguage.googleapis.com/v1beta/openai
                       @Value("${OPENAI_BASE_URL:https://api.openai.com/v1}") String baseUrl) {
        this.tools = tools;
        this.json = json;
        this.apiKey = apiKey;
        this.model = model;
        this.http = RestClient.builder().baseUrl(baseUrl).build();
    }

    public String reply(List<ChatMessage> history) {
        if (apiKey.isBlank()) {
            throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, "Chatbot is not configured (missing OPENAI_API_KEY)");
        }
        List<Object> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", SYSTEM_PROMPT));
        for (ChatMessage m : history) {
            messages.add(Map.of("role", m.role(), "content", m.content()));
        }

        for (int round = 0; round <= MAX_TOOL_ROUNDS; round++) {
            JsonNode message = callOpenAi(messages, round < MAX_TOOL_ROUNDS);
            JsonNode toolCalls = message.path("tool_calls");
            if (!toolCalls.isArray() || toolCalls.isEmpty()) {
                return message.path("content").asString("");
            }
            // Keep the assistant's tool-call message, then answer each call
            messages.add(json.convertValue(message, Map.class));
            for (JsonNode call : toolCalls) {
                String name = call.path("function").path("name").asString();
                JsonNode args = json.readTree(call.path("function").path("arguments").asString("{}"));
                Object result = tools.call(name, args);
                Map<String, Object> toolMsg = new LinkedHashMap<>();
                toolMsg.put("role", "tool");
                toolMsg.put("tool_call_id", call.path("id").asString());
                toolMsg.put("content", json.writeValueAsString(result));
                messages.add(toolMsg);
            }
        }
        throw new AppException(HttpStatus.BAD_GATEWAY, "Chatbot could not finish the answer");
    }

    private JsonNode callOpenAi(List<Object> messages, boolean allowTools) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        if (allowTools) {
            body.put("tools", tools.definitions());
        }
        try {
            String raw = http.post().uri("/chat/completions")
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(json.writeValueAsString(body))
                    .retrieve()
                    .body(String.class);
            return json.readTree(raw).path("choices").path(0).path("message");
        } catch (RestClientException e) {
            log.error("OpenAI request failed: {}", e.getMessage());
            throw new AppException(HttpStatus.BAD_GATEWAY, "Chatbot is temporarily unavailable");
        }
    }
}
