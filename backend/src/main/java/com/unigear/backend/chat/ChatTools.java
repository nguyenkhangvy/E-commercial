package com.unigear.backend.chat;

import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.service.ProductService;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Functions the AI may call. Each returns plain data that is sent back to OpenAI as JSON. */
@Component
public class ChatTools {
    private static final int MAX_RESULTS = 10;
    private final ProductService productService;

    public ChatTools(ProductService productService) {
        this.productService = productService;
    }

    /** OpenAI "tools" definitions. */
    public List<Map<String, Object>> definitions() {
        return List.of(
                function("search_products",
                        "Tìm sản phẩm của shop. Chỉ so khớp với TÊN sản phẩm, không tìm trong mô tả. "
                        + "Trả về tối đa 10 sản phẩm gồm productId, name, storeId; danh sách rỗng nếu không có.",
                        Map.of("type", "object",
                                "properties", Map.of("keyword", Map.of("type", "string", "description",
                                        "1-2 từ chỉ LOẠI sản phẩm hoặc THƯƠNG HIỆU, không kèm tính năng. "
                                        + "Ví dụ đúng: 'tai nghe', 'chuột', 'Logitech'. Ví dụ sai: 'tai nghe chống ồn'.")),
                                "required", List.of("keyword"))),
                function("get_product",
                        "Xem chi tiết một sản phẩm theo productId.",
                        Map.of("type", "object",
                                "properties", Map.of("productId", Map.of("type", "integer")),
                                "required", List.of("productId"))));
    }

    public Object call(String name, JsonNode args) {
        try {
            return switch (name) {
                case "search_products" -> {
                    List<ProductResponse> found = productService.search(args.path("keyword").asString(""), null);
                    yield found.stream().limit(MAX_RESULTS).map(this::summary).toList();
                }
                case "get_product" -> detail(productService.getById(args.path("productId").asLong()));
                default -> Map.of("error", "Unknown function " + name);
            };
        } catch (AppException e) {
            return Map.of("error", e.getMessage());
        }
    }

    private Map<String, Object> summary(ProductResponse p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("productId", p.getProductId());
        m.put("name", p.getName());
        m.put("storeId", p.getStoreId());
        return m;
    }

    private Map<String, Object> detail(ProductResponse p) {
        Map<String, Object> m = summary(p);
        m.put("categoryId", p.getCategoryId());
        m.put("description", p.getDescription());
        return m;
    }

    private static Map<String, Object> function(String name, String description, Map<String, Object> parameters) {
        return Map.of("type", "function",
                "function", Map.of("name", name, "description", description, "parameters", parameters));
    }
}
