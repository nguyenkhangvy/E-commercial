package com.unigear.backend.chat;

import com.unigear.backend.dto.response.CategoryResponse;
import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.dto.response.ProductVariantResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.service.CategoryService;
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
 */
@Component
public class ChatTools {
    private static final int MAX_RESULTS = 10;
    private final ProductService productService;
    private final CategoryService categoryService;

    public ChatTools(ProductService productService, CategoryService categoryService) {
        this.productService = productService;
        this.categoryService = categoryService;
    }

    /** Tool definitions sent to the AI: name, when to use it, and a JSON Schema of the arguments. */
    public List<Map<String, Object>> definitions() {
        return List.of(
                function("list_categories",
                        "Lấy danh sách danh mục sản phẩm (categoryId, tên). Gọi trước khi tìm theo loại sản phẩm "
                                + "để biết categoryId, ví dụ khách hỏi 'điện thoại', 'laptop', 'tai nghe'.",
                        Map.of("type", "object", "properties", Map.of())),
                function("search_products",
                        "Tìm sản phẩm đang bán. Có thể lọc theo danh mục và/hoặc từ khoá. Chỉ so khớp TÊN sản phẩm. "
                                + "Trả về tối đa 10 sản phẩm: productId, name, categoryName, minPrice (giá thấp nhất, VND).",
                        Map.of("type", "object",
                                "properties", Map.of(
                                        "keyword", Map.of("type", "string", "description",
                                                "1-2 từ có trong tên: loại hoặc thương hiệu, vd 'iPhone', 'Samsung', 'tai nghe'. "
                                                        + "Không kèm tính năng (sai: 'tai nghe chống ồn'). Bỏ trống nếu chỉ lọc theo danh mục."),
                                        "categoryId", Map.of("type", "integer", "description",
                                                "Lấy từ list_categories. Bỏ trống nếu không lọc theo danh mục.")))),
                function("get_product",
                        "Xem chi tiết 1 sản phẩm: mô tả/thông số và danh sách phiên bản (variant) với tên, giá (VND), tồn kho. "
                                + "Dùng khi khách hỏi giá, màu, dung lượng, còn hàng hay thông số.",
                        Map.of("type", "object",
                                "properties", Map.of("productId", Map.of("type", "integer")),
                                "required", List.of("productId"))));
    }

    /** Runs the function the AI asked for. Errors are returned as data so the AI can explain them. */
    public Object call(String name, JsonNode args) {
        try {
            return switch (name) {
                case "list_categories" -> categoryService.getAll().stream().map(this::category).toList();
                case "search_products" -> {
                    String keyword = args.path("keyword").asString("");
                    Long categoryId = args.hasNonNull("categoryId") ? args.path("categoryId").asLong() : null;
                    yield productService.search(keyword, categoryId).stream()
                            .limit(MAX_RESULTS).map(this::summary).toList();
                }
                case "get_product" -> detail(productService.getById(args.path("productId").asLong()));
                default -> Map.of("error", "Unknown function " + name);
            };
        } catch (AppException e) {
            return Map.of("error", e.getMessage());
        }
    }

    private Map<String, Object> category(CategoryResponse c) {
        return Map.of("categoryId", c.getCategoryId(), "name", c.getCategoryName());
    }

    private Map<String, Object> summary(ProductResponse p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("productId", p.getProductId());
        m.put("name", p.getName());
        m.put("categoryName", p.getCategoryName());
        m.put("minPrice", p.getMinPrice());
        return m;
    }

    private Map<String, Object> detail(ProductResponse p) {
        Map<String, Object> m = summary(p);
        m.put("description", p.getDescription());
        List<ProductVariantResponse> variants = p.getVariants() == null ? List.of() : p.getVariants();
        m.put("variants", variants.stream().map(v -> Map.of(
                "variantName", v.getName(),
                "price", v.getPrice(),
                "inStock", v.getStock() != null && v.getStock() > 0)).toList());
        return m;
    }

    private static Map<String, Object> function(String name, String description, Map<String, Object> parameters) {
        return Map.of("type", "function",
                "function", Map.of("name", name, "description", description, "parameters", parameters));
    }
}
