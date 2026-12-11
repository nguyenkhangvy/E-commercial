package com.unigear.backend.service;

import com.unigear.backend.dao.CartItemDao;
import com.unigear.backend.dao.ProductDao;
import com.unigear.backend.dao.ProductVariantDao;
import com.unigear.backend.dao.StoreDao;
import com.unigear.backend.dto.request.CartItemRequest;
import com.unigear.backend.dto.request.CartItemUpdateRequest;
import com.unigear.backend.dto.response.CartItemResponse;
import com.unigear.backend.dto.response.CartResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.CartItem;
import com.unigear.backend.model.Product;
import com.unigear.backend.model.ProductVariant;
import com.unigear.backend.model.Store;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
public class CartService {
    private final CartItemDao cartItemDao;
    private final ProductVariantDao productVariantDao;
    private final ProductDao productDao;
    private final StoreDao storeDao;

    public CartService(CartItemDao cartItemDao, ProductVariantDao productVariantDao, ProductDao productDao, StoreDao storeDao) {
        this.cartItemDao = cartItemDao;
        this.productVariantDao = productVariantDao;
        this.productDao = productDao;
        this.storeDao = storeDao;
    }

    // GET: the whole cart with totals
    public CartResponse getCart(Long userId) {
        List<CartItemResponse> items = new ArrayList<>();
        int totalQuantity = 0;
        BigDecimal totalAmount = BigDecimal.ZERO;

        for (CartItem item : cartItemDao.findByUserId(userId)) {
            ProductVariant variant = productVariantDao.findById(item.getVariantId());
            if (variant == null) {
                continue;
            }
            Product product = productDao.findById(variant.getProductId());
            if (product == null) {
                continue;
            }
            CartItemResponse r = toResponse(item, variant, product);
            items.add(r);

            if (Boolean.TRUE.equals(item.getIsSelected())) {
                totalQuantity += item.getQuantity();
                totalAmount = totalAmount.add(r.getLineTotal());
            }
        }
        CartResponse cart = new CartResponse();
        cart.setItems(items);
        cart.setTotalAmount(totalAmount);
        cart.setTotalQuantity(totalQuantity);
        return cart;

    }

    // POST: add a variant to the cart (or increase quantity if it is already there)
    public CartItemResponse addItem(Long userId, CartItemRequest req) {
        ProductVariant variant = getAvailableVariant(req.getVariantId());
        Product product = productDao.findById(variant.getProductId());

        CartItem existing = cartItemDao.findByUserIdAndVariantId(userId, req.getVariantId());
        if (existing == null) {
            checkStock(variant, req.getQuantity());
            CartItem item = new CartItem();
            item.setUserId(userId);
            item.setVariantId(req.getVariantId());
            item.setQuantity(req.getQuantity());
            item.setIsSelected(true);
            cartItemDao.insert(item);
            return toResponse(item, variant, product);
        }
        int newQuantity = existing.getQuantity() + req.getQuantity();
        checkStock(variant, newQuantity);
        existing.setQuantity(newQuantity);
        cartItemDao.update(existing);
        return toResponse(existing, variant, product);
    }

    // PATCH: change quantity and/or selected
    public CartItemResponse updateItem(Long userId, Long variantId, CartItemUpdateRequest req) {
        CartItem item = cartItemDao.findByUserIdAndVariantId(userId, variantId);
        if (item == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "Item not found in cart");
        }
        ProductVariant variant = getAvailableVariant(variantId);
        Product product = productDao.findById(variant.getProductId());

        if (req.getQuantity() != null) {
            checkStock(variant, req.getQuantity());
            item.setQuantity(req.getQuantity());
        }
        if (req.getSelected() != null) {
            item.setIsSelected(req.getSelected());
        }
        cartItemDao.update(item);
        return toResponse(item, variant, product);
    }

    // DELETE: remove one variant from the cart
    public void removeItem(Long userId, Long variantId) {
        int deleted = cartItemDao.delete(userId, variantId);
        if (deleted == 0) {
            throw new AppException(HttpStatus.NOT_FOUND, "Item not found in cart");
        }
    }

    // A variant can be bought only if it exists, its product is APPROVED and its store is ACTIVE
    private ProductVariant getAvailableVariant(Long variantId) {
        ProductVariant variant = productVariantDao.findById(variantId);
        if (variant == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "Variant not found");
        }
        Product product = productDao.findById(variant.getProductId());
        if (product == null || !"APPROVED".equals(product.getStatus())) {
            throw new AppException(HttpStatus.NOT_FOUND, "Product not found");
        }
        Store store = storeDao.findById(product.getStoreId());
        if (store == null || !"ACTIVE".equals(store.getStatus())) {
            throw new AppException(HttpStatus.NOT_FOUND, "Store not found");
        }
        return variant;
    }

    // Business rule: cannot put more items in the cart than the stock
    public void checkStock(ProductVariant variant, int quantity) {
        if (quantity > variant.getStock()) {
            throw new AppException(HttpStatus.BAD_REQUEST,
                    "Only " + variant.getStock() + " items left in stock");
        }
    }

    private CartItemResponse toResponse(CartItem item, ProductVariant variant, Product product) {
        CartItemResponse r = new CartItemResponse();
        r.setVariantId(variant.getVariantId());
        r.setProductId(product.getProductId());
        r.setStoreId(product.getStoreId());
        r.setProductName(product.getName());
        r.setVariantName(variant.getName());
        // use the variant image if it has one, otherwise the product thumbnail
        if (variant.getImageUrl() != null) {
            r.setImageUrl(variant.getImageUrl());
        } else {
            r.setImageUrl(product.getThumbnailUrl());
        }
        r.setPrice(variant.getPrice());
        r.setStock(variant.getStock());
        r.setQuantity(item.getQuantity());
        r.setSelected(item.getIsSelected());
        r.setLineTotal(variant.getPrice().multiply(BigDecimal.valueOf(item.getQuantity())));
        return r;
    }
}
