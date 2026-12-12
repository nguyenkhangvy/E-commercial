package com.unigear.backend.chat;

import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.dto.response.ProductVariantResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.service.ProductService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Tests the bridge between the AI and our data. ProductService is a Mockito fake: no database, no AI call. */
class ChatToolsTest {
    private final JsonMapper json = JsonMapper.builder().build();
    private final ProductService products = mock(ProductService.class);
    private final ChatTools tools = new ChatTools(products);

    private JsonNode args(String s) {
        return json.readTree(s);
    }

    private static ProductResponse product(long id, String name, int variantCount, int outOfStockIndex) {
        ProductResponse p = new ProductResponse();
        p.setProductId(id);
        p.setName(name);
        p.setCategoryName("Điện thoại");
        p.setDescription("Chip A19 Pro");
        List<ProductVariantResponse> vs = new ArrayList<>();
        for (int i = 0; i < variantCount; i++) {
            ProductVariantResponse v = new ProductVariantResponse();
            v.setVariantId(id * 100 + i);
            v.setName("Phiên bản " + i);
            v.setPrice(BigDecimal.valueOf(1_000_000L * (i + 1)));
            v.setStock(i == outOfStockIndex ? 0 : 5);
            vs.add(v);
        }
        p.setVariants(vs);
        return p;
    }

    @Test
    void definitionsDescribeTwoFunctionsWithJsonSchema() {
        List<Map<String, Object>> defs = tools.definitions();
        List<String> names = defs.stream().map(d -> (String) ((Map<?, ?>) d.get("function")).get("name")).toList();
        assertEquals(List.of("search_products", "get_product"), names);
        Map<?, ?> getProduct = (Map<?, ?>) defs.get(1).get("function");
        assertEquals(List.of("productId"), ((Map<?, ?>) getProduct.get("parameters")).get("required"));
    }

    @Test
    void searchReturnsAtMost8ProductsWith5VariantsEach() {
        List<ProductResponse> found = new ArrayList<>();
        for (long id = 1; id <= 10; id++) {
            found.add(product(id, "iPhone " + id, 0, -1));
            when(products.getById(id)).thenReturn(product(id, "iPhone " + id, 7, 0));
        }
        when(products.search("iPhone", 1L)).thenReturn(found);

        List<?> result = (List<?>) tools.call("search_products", args("{\"keyword\":\"iPhone\",\"categoryId\":1}"));

        assertEquals(8, result.size(), "max 8 products to keep the prompt small");
        Map<?, ?> first = (Map<?, ?>) result.get(0);
        assertEquals(5, ((List<?>) first.get("variants")).size(), "max 5 variants per product in search");
        assertEquals(2, first.get("moreVariants"), "7 variants - 5 shown = 2 more");
        Map<?, ?> v0 = (Map<?, ?>) ((List<?>) first.get("variants")).get(0);
        assertEquals(false, v0.get("inStock"), "stock 0 is reported as out of stock");
        assertFalse(v0.containsKey("stock"), "the exact stock number is not sent to the AI");
    }

    @Test
    void searchWithoutCategoryPassesNull() {
        when(products.search("tai nghe", null)).thenReturn(List.of());
        assertEquals(List.of(), tools.call("search_products", args("{\"keyword\":\"tai nghe\"}")));
        verify(products).search("tai nghe", null);
    }

    @Test
    void getProductReturnsAllVariantsAndDescription() {
        when(products.getById(3L)).thenReturn(product(3, "iPhone 17 Pro Max", 12, 4));

        Map<?, ?> result = (Map<?, ?>) tools.call("get_product", args("{\"productId\":3}"));

        assertEquals(12, ((List<?>) result.get("variants")).size());
        assertEquals(0, result.get("moreVariants"));
        assertEquals("Chip A19 Pro", result.get("description"));
        verify(products, times(1)).getById(3L);    // product is loaded once, not twice
    }

    @Test
    void errorsComeBackAsDataForTheAi() {
        when(products.getById(anyLong())).thenThrow(new AppException(HttpStatus.NOT_FOUND, "Product not found"));
        assertEquals(Map.of("error", "Product not found"), tools.call("get_product", args("{\"productId\":999}")));
        assertEquals(Map.of("error", "Unknown function drop_table"), tools.call("drop_table", args("{}")));
    }

    @Test
    void variantWithNullPriceDoesNotCrash() {
        ProductResponse p = product(5, "Webcam", 1, -1);
        p.getVariants().get(0).setPrice(null);
        when(products.getById(5L)).thenReturn(p);
        Map<?, ?> result = (Map<?, ?>) tools.call("get_product", args("{\"productId\":5}"));
        assertNull(((Map<?, ?>) ((List<?>) result.get("variants")).get(0)).get("price"));
    }

    @Test
    void unexpectedExceptionBecomesErrorData() {
        when(products.getById(anyLong())).thenThrow(new IllegalStateException("db down"));
        assertEquals(Map.of("error", "tool failed: IllegalStateException"), tools.call("get_product", args("{\"productId\":1}")));
    }
}
