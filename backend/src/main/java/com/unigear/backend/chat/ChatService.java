package com.unigear.backend.chat;

import com.unigear.backend.exception.AppException;
import com.unigear.backend.service.CategoryService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@Service
public class ChatService {
    private static final int MAX_TOOL_ROUNDS = 5;
    // Without timeouts a stuck AI API would keep the request (and a server thread) waiting forever
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(10);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(45);   // Gemini 3 "thinks" before answering
    private static final String BUSY = "Trợ lý AI đang bận, bạn thử lại sau ít phút nhé";
    // %s is replaced by the current category list, so the AI does not need an extra call to look it up
    private static final String SYSTEM_PROMPT = """
            Bạn là nhân viên tư vấn bán hàng của UniGear, sàn thương mại điện tử đồ công nghệ.
            - Trả lời bằng ngôn ngữ của khách (mặc định tiếng Việt), thân thiện, ngắn gọn.
            - Chỉ tư vấn về sản phẩm đang bán trên UniGear. Mọi thông tin sản phẩm, giá, phiên bản PHẢI lấy từ các function; không tự bịa.
            - Danh mục hiện có (categoryId: tên): %s
              Khách hỏi theo loại sản phẩm thì gọi search_products với categoryId tương ứng.
            - search_products đã trả kèm tối đa 5 phiên bản (tên, giá, còn hàng) của mỗi sản phẩm: dùng luôn để báo giá.
              Chỉ gọi get_product khi cần mô tả/thông số, hoặc khi sản phẩm có moreVariants > 0 mà khách hỏi phiên bản không nằm trong danh sách.
            - Khách hỏi theo tính năng (vd "tai nghe chống ồn"): tìm theo danh mục rồi chọn sản phẩm phù hợp; cần thì get_product để đọc mô tả.
            - Ghi giá dạng 33.990.000đ. Phiên bản inStock=false thì nói là tạm hết hàng.
            - Nếu tìm không ra, thử lại một lần với từ khoá ngắn hơn; vẫn không có thì nói thật và gợi ý khách từ khoá khác.
            - Không nhận đặt hàng hay thanh toán qua chat; hướng dẫn khách chọn phiên bản và thêm vào giỏ trên trang sản phẩm.
            """;

    private final ChatTools tools;
    private final CategoryService categoryService;
    private final JsonMapper json;
    private final RestClient http;
    private final String apiKey;
    private final String model;

    public ChatService(ChatTools tools, CategoryService categoryService, JsonMapper json,
                       @Value("${OPENAI_API_KEY:}") String apiKey,
                       @Value("${OPENAI_MODEL:gpt-4o-mini}") String model,
                       // Any OpenAI-compatible API works, e.g. Gemini:
                       // https://generativelanguage.googleapis.com/v1beta/openai
                       @Value("${OPENAI_BASE_URL:https://api.openai.com/v1}") String baseUrl) {
        this.tools = tools;
        this.categoryService = categoryService;
        this.json = json;
        this.apiKey = apiKey;
        this.model = model;
        // Java's built-in HttpClient (the RestClient default), now with explicit timeouts
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(CONNECT_TIMEOUT).build());
        factory.setReadTimeout(READ_TIMEOUT);
        this.http = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    public String reply(List<ChatMessage> history) {
        if (apiKey.isBlank()) {
            throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, "Trợ lý AI chưa được cấu hình (thiếu OPENAI_API_KEY)");
        }
        List<Object> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemPrompt()));
        for (ChatMessage m : history) {
            messages.add(Map.of("role", m.role(), "content", m.content()));
        }

        for (int round = 0; round <= MAX_TOOL_ROUNDS; round++) {
            JsonNode message = callOpenAi(messages, round < MAX_TOOL_ROUNDS);
            JsonNode toolCalls = message.path("tool_calls");
            if (!toolCalls.isArray() || toolCalls.isEmpty()) {
                log.info("Chat answered after {} AI call(s)", round + 1);
                return message.path("content").asString("");
            }
            // Keep the assistant's tool-call message, then answer each call
            messages.add(json.convertValue(message, Map.class));
            for (JsonNode call : toolCalls) {
                String name = call.path("function").path("name").asString();
                Object result;
                try {
                    JsonNode args = json.readTree(call.path("function").path("arguments").asString("{}"));
                    result = tools.call(name, args);
                } catch (JacksonException e) {
                    // the model sometimes sends truncated/invalid JSON arguments: tell it, do not fail the request
                    result = Map.of("error", "invalid arguments JSON, please call the function again");
                }
                Map<String, Object> toolMsg = new LinkedHashMap<>();
                toolMsg.put("role", "tool");
                toolMsg.put("tool_call_id", call.path("id").asString());
                toolMsg.put("content", json.writeValueAsString(result));
                messages.add(toolMsg);
            }
        }
        throw new AppException(HttpStatus.BAD_GATEWAY, "Trợ lý AI chưa trả lời được câu này, bạn hỏi lại ngắn gọn hơn nhé");
    }

    private String systemPrompt() {
        String categories = categoryService.getAll().stream()
                .map(c -> c.getCategoryId() + ": " + c.getCategoryName())
                .collect(Collectors.joining(", "));
        return SYSTEM_PROMPT.formatted(categories);
    }

    private JsonNode callOpenAi(List<Object> messages, boolean allowTools) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        if (allowTools) {
            body.put("tools", tools.definitions());
        }
        String json = this.json.writeValueAsString(body);
        // 429 (rate limit) and 503 (model overloaded) are temporary: retry with backoff 1s, 2s.
        // Guidance: https://ai.google.dev/gemini-api/docs/troubleshooting
        for (int attempt = 1; ; attempt++) {
            try {
                String raw = http.post().uri("/chat/completions")
                        .header("Authorization", "Bearer " + apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(json)
                        .retrieve()
                        .body(String.class);
                return this.json.readTree(raw).path("choices").path(0).path("message");
            } catch (HttpStatusCodeException e) {
                int code = e.getStatusCode().value();
                if ((code == 429 || code == 503) && attempt < 3) {
                    log.warn("AI API returned {}, retry {}", code, attempt);
                    sleep(1000L * attempt);
                    continue;
                }
                log.error("AI request failed: {}", e.getMessage());
                throw new AppException(HttpStatus.BAD_GATEWAY, BUSY);
            } catch (RestClientException e) {
                log.error("AI request failed: {}", e.getMessage(), e.getMostSpecificCause());
                throw new AppException(HttpStatus.BAD_GATEWAY, BUSY);
            }
        }
    }

    private static void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
