package com.unigear.backend.chat;

import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.dto.response.ProductVariantResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.service.ProductService;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Functions the AI may call (OpenAI "function calling":
 * https://platform.openai.com/docs/guides/function-calling).
 * The AI only REQUESTS a call; this class runs it with the app's own services and returns plain data.
 * Categories are not a tool: ChatService puts them in the system prompt to save one AI round trip.
 */
@Component
public class ChatTools {
    private static final int MAX_RESULTS = 8;
    private static final int VARIANTS_IN_SEARCH = 5;
    private final ProductService productService;

    public ChatTools(ProductService productService) {
        this.productService = productService;
    }

    /** Tool definitions sent to the AI: name, when to use it, and a JSON Schema of the arguments. */
    public List<Map<String, Object>> definitions() {
        return List.of(
                function("search_products",
                        "Tìm sản phẩm đang bán theo danh mục và/hoặc từ khoá (chỉ so khớp TÊN sản phẩm). "
                                + "Trả về tối đa 8 sản phẩm, mỗi sản phẩm kèm tối đa 5 phiên bản (variantName, price VND, inStock) "
                                + "và moreVariants = số phiên bản còn lại chưa liệt kê.",
                        Map.of("type", "object",
                                "properties", Map.of(
                                        "keyword", Map.of("type", "string", "description",
                                                "1-2 từ có trong tên: loại hoặc thương hiệu, vd 'iPhone', 'Samsung', 'tai nghe'. "
                                                        + "Không kèm tính năng (sai: 'tai nghe chống ồn'). Bỏ trống nếu chỉ lọc theo danh mục."),
                                        "categoryId", Map.of("type", "integer", "description",
                                                "categoryId trong danh sách danh mục ở system prompt. Bỏ trống nếu không lọc theo danh mục.")))),
                function("get_product",
                        "Xem chi tiết 1 sản phẩm: mô tả/thông số và TẤT CẢ phiên bản với giá (VND), còn hàng. "
                                + "Dùng khi cần thông số, hoặc phiên bản khách hỏi không có trong kết quả search_products.",
                        Map.of("type", "object",
                                "properties", Map.of("productId", Map.of("type", "integer")),
                                "required", List.of("productId"))));
    }

    /** Runs the function the AI asked for. Errors are returned as data so the AI can explain them. */
    public Object call(String name, JsonNode args) {
        try {
            return switch (name) {
                case "search_products" -> {
                    String keyword = args.path("keyword").asString("");
                    Long categoryId = args.hasNonNull("categoryId") ? args.path("categoryId").asLong() : null;
                    yield productService.search(keyword, categoryId).stream()
                            .limit(MAX_RESULTS)
                            .map(p -> withVariants(productService.getById(p.getProductId()), VARIANTS_IN_SEARCH))
                            .toList();
                }
                case "get_product" -> {
                    ProductResponse p = productService.getById(args.path("productId").asLong());
                    Map<String, Object> m = withVariants(p, Integer.MAX_VALUE);
                    m.put("description", p.getDescription());
                    yield m;
                }
                default -> Map.of("error", "Unknown function " + name);
            };
        } catch (AppException e) {
            return Map.of("error", String.valueOf(e.getMessage()));
        } catch (RuntimeException e) {
            // never let one bad tool call turn the whole chat answer into a 500
            return Map.of("error", "tool failed: " + e.getClass().getSimpleName());
        }
    }

    private Map<String, Object> withVariants(ProductResponse p, int limit) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("productId", p.getProductId());
        m.put("name", p.getName());
        m.put("categoryName", p.getCategoryName());
        m.put("minPrice", p.getMinPrice());
        List<ProductVariantResponse> variants = p.getVariants() == null ? List.of() : p.getVariants();
        m.put("variants", variants.stream().limit(limit).map(v -> {
            // LinkedHashMap accepts null values (Map.of would throw NullPointerException)
            Map<String, Object> vm = new LinkedHashMap<>();
            vm.put("variantName", v.getName());
            vm.put("price", v.getPrice());
            vm.put("inStock", v.getStock() != null && v.getStock() > 0);
            return vm;
        }).toList());
        m.put("moreVariants", Math.max(0, variants.size() - limit));
        return m;
    }

    private static Map<String, Object> function(String name, String description, Map<String, Object> parameters) {
        return Map.of("type", "function",
                "function", Map.of("name", name, "description", description, "parameters", parameters));
    }
}
