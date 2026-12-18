package com.unigear.backend.service;

import com.unigear.backend.dao.*;
import com.unigear.backend.dto.request.OrderFilter;
import com.unigear.backend.dto.request.OrderRequest;
import com.unigear.backend.dto.request.PageQuery;
import com.unigear.backend.dto.request.StatusRequest;
import com.unigear.backend.dto.response.OrderItemResponse;
import com.unigear.backend.dto.response.OrderResponse;
import com.unigear.backend.dto.response.PageResult;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

@Service
public class OrderService {
    private static final Set<String> ORDER_STATUSES =
            Set.of("PENDING", "CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED");

    // The app only supports paying with the UniGear wallet
    private static final String PAYMENT_METHOD = "E_WALLET";
    // Fixed shipping fee for each order (one order per store)
    private static final BigDecimal SHIPPING_FEE = new BigDecimal("30000");

    private final OrderDao orderDao;
    private final OrderItemDao orderItemDao;
    private final CartItemDao cartItemDao;
    private final ProductVariantDao variantDao;
    private final ProductDao productDao;
    private final StoreDao storeDao;
    private final UserDao userDao;
    private final WalletTransactionDao walletTransactionDao;

    public OrderService(OrderDao orderDao, OrderItemDao orderItemDao, CartItemDao cartItemDao,
                        ProductVariantDao variantDao, ProductDao productDao, StoreDao storeDao,
                        UserDao userDao, WalletTransactionDao walletTransactionDao) {
        this.orderDao = orderDao;
        this.orderItemDao = orderItemDao;
        this.cartItemDao = cartItemDao;
        this.variantDao = variantDao;
        this.productDao = productDao;
        this.storeDao = storeDao;
        this.userDao = userDao;
        this.walletTransactionDao = walletTransactionDao;
    }

    // POST: checkout the selected cart items and pay with the wallet. One order is created per store.
    // @Transactional: if anything fails, every insert/update in this method is rolled back
    // (no order, no stock change, no money taken).
    @Transactional
    public List<OrderResponse> placeOrder(Long userId, OrderRequest req) {
        // 0. Lock this user's row first. If the customer clicks "Place order" twice,
        //    the second request waits here until the first one commits. By then the cart
        //    is already empty, so the second request gets 400 instead of a duplicate order.
        User user = userDao.findByIdForUpdate(userId);

        // 1. Group the selected cart items by store.
        //    TreeMap = stores in store_id order, and the cart comes back in variant_id order, so every checkout
        //    locks variant rows in the same order. Two customers buying the same items then queue up instead
        //    of each holding one row and waiting for the other's (deadlock).
        Map<Long, List<CartItem>> itemsByStore = new TreeMap<>();
        Map<Long, ProductVariant> variants = new LinkedHashMap<>();   // variantId -> variant (for the snapshot)
        Map<Long, String> productNames = new LinkedHashMap<>();       // variantId -> product name (for the snapshot)
        BigDecimal grandTotal = BigDecimal.ZERO;

        for (CartItem item : cartItemDao.findByUserId(userId)) {
            if (!Boolean.TRUE.equals(item.getIsSelected())) {
                continue;
            }
            ProductVariant variant = getAvailableVariant(item.getVariantId());
            Product product = productDao.findById(variant.getProductId());
            variants.put(variant.getVariantId(), variant);
            productNames.put(variant.getVariantId(), product.getName());

            List<CartItem> storeItems = itemsByStore.get(product.getStoreId());
            if (storeItems == null) {
                storeItems = new ArrayList<>();
                itemsByStore.put(product.getStoreId(), storeItems);
                grandTotal = grandTotal.add(SHIPPING_FEE);   // one shipping fee per store
            }
            storeItems.add(item);
            grandTotal = grandTotal.add(variant.getPrice().multiply(BigDecimal.valueOf(item.getQuantity())));
        }
        if (itemsByStore.isEmpty()) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Please select at least one item in your cart");
        }

        // 2. Check the wallet balance before creating anything (user was loaded and locked in step 0)
        if (user.getBalance().compareTo(grandTotal) < 0) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Insufficient wallet balance. Order total is "
                    + grandTotal + " but your balance is " + user.getBalance());
        }

        // 3. Take the money. The "balance >= ?" guard in the SQL protects against two checkouts at the same time
        int updated = userDao.decreaseBalance(userId, grandTotal);
        if (updated == 0) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Insufficient wallet balance");
        }

        // 4. Create one order per store, take stock, write one PAYMENT line per order
        List<OrderResponse> result = new ArrayList<>();
        for (Map.Entry<Long, List<CartItem>> entry : itemsByStore.entrySet()) {
            Order order = new Order();
            order.setUserId(userId);
            order.setStoreId(entry.getKey());
            order.setPaymentMethod(PAYMENT_METHOD);
            order.setShippingFee(SHIPPING_FEE);
            order.setRecipientName(req.getRecipientName());
            order.setPhone(req.getPhone());
            order.setAddress(req.getAddress());
            Long orderId = orderDao.insert(order);

            for (CartItem cartItem : entry.getValue()) {
                int ok = variantDao.decreaseStock(cartItem.getVariantId(), cartItem.getQuantity());
                if (ok == 0) {
                    // Read the stock again with a locking read. A plain findById here would return this
                    // transaction's old snapshot (REPEATABLE READ): "only 1 left" when another customer
                    // has just bought the last one.
                    int left = variantDao.findStockForUpdate(cartItem.getVariantId());
                    String item = productNames.get(cartItem.getVariantId()) + " ("
                            + variants.get(cartItem.getVariantId()).getName() + ")";
                    throw new AppException(HttpStatus.BAD_REQUEST, left == 0
                            ? item + " is sold out. Please update your cart"
                            : "Only " + left + " left of " + item + ". Please update your cart");
                }
                OrderItem orderItem = new OrderItem();
                orderItem.setOrderId(orderId);
                orderItem.setVariantId(cartItem.getVariantId());
                orderItem.setQuantity(cartItem.getQuantity());
                ProductVariant variant = variants.get(cartItem.getVariantId());
                orderItem.setProductName(productNames.get(cartItem.getVariantId()));
                orderItem.setVariantName(variant.getName());
                orderItem.setUnitPrice(variant.getPrice());
                orderItemDao.insert(orderItem);
            }

            OrderResponse response = toResponse(orderDao.findById(orderId));
            addWalletTransaction(userId, orderId, response.getTotalAmount().negate(), "PAYMENT");
            result.add(response);
        }

        // 5. The ordered items leave the cart
        cartItemDao.deleteSelectedByUserId(userId);
        return result;
    }

    // GET lists with 8 filters (status, from, to, minTotal, maxTotal, q, storeId, userId), sort and paging.
    // adminView = GET /admin/orders (every order). Otherwise GET /orders: a customer sees only own orders,
    // a seller only the orders of own store (whatever storeId the request sends).
    public PageResult<OrderResponse> search(Long userId, String roleCode, boolean adminView, OrderFilter f,
                                            Integer page, Integer size, String sort) {
        PageQuery pageQuery = PageQuery.of(page, size, sort, OrderDao.SORT_COLUMNS.keySet());
        checkFilter(f);
        Long customerId;
        Long storeId;
        if (adminView && "ADMIN".equals(roleCode)) {
            customerId = f.getUserId();
            storeId = f.getStoreId();
        } else if (!adminView && "CUSTOMER".equals(roleCode)) {
            customerId = userId;
            storeId = f.getStoreId();
        } else if (!adminView && "SELLER".equals(roleCode)) {
            customerId = null;
            storeId = getSellerStoreId(userId);
        } else {
            throw new AppException(HttpStatus.FORBIDDEN, "You do not have permission");
        }
        List<OrderResponse> items = new ArrayList<>();
        for (Order o : orderDao.searchPage(f, customerId, storeId, pageQuery)) {
            items.add(toResponse(o));
        }
        long total = orderDao.countSearch(f, customerId, storeId);
        return new PageResult<>(items, total, pageQuery.getPage(), pageQuery.getSize());
    }

    // Checks the filter values; a wrong value is a 400 that says what is wrong
    private void checkFilter(OrderFilter f) {
        if (f.getStatus() == null || f.getStatus().isBlank()) {
            f.setStatus(null);
        } else {
            f.setStatus(f.getStatus().trim().toUpperCase());
            if (!ORDER_STATUSES.contains(f.getStatus())) {
                throw new AppException(HttpStatus.BAD_REQUEST, "status must be one of " + ORDER_STATUSES);
            }
        }
        if (f.getFrom() != null && f.getTo() != null && f.getFrom().isAfter(f.getTo())) {
            throw new AppException(HttpStatus.BAD_REQUEST, "from must not be after to");
        }
        if ((f.getMinTotal() != null && f.getMinTotal().signum() < 0)
                || (f.getMaxTotal() != null && f.getMaxTotal().signum() < 0)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Totals must not be negative");
        }
        if (f.getMinTotal() != null && f.getMaxTotal() != null && f.getMinTotal().compareTo(f.getMaxTotal()) > 0) {
            throw new AppException(HttpStatus.BAD_REQUEST, "minTotal must not be greater than maxTotal");
        }
    }

    // GET /{id}: only the customer who bought it or the seller of that store can see it
    public OrderResponse getById(Long userId, String roleCode, Long orderId) {
        return toResponse(getOwnedOrder(userId, roleCode, orderId));
    }

    // PATCH /{id}: change status.
    // Customer: cancel a PENDING or CONFIRMED order, or confirm "received" (SHIPPING -> DELIVERED).
    // Seller: PENDING -> CONFIRMED -> SHIPPING, can cancel while PENDING or CONFIRMED.
    // Any cancel gives the money back to the customer's wallet and puts the stock back.
    // DELIVERED (customer received the order) is the moment the shop gets paid.
    @Transactional
    public OrderResponse updateStatus(Long userId, String roleCode, Long orderId, StatusRequest req) {
        Order order = getOwnedOrder(userId, roleCode, orderId);
        String from = order.getStatus();
        String to = req.getStatus();

        boolean allowed;
        if ("CUSTOMER".equals(roleCode)) {
            allowed = ("PENDING".equals(from) && "CANCELLED".equals(to))
                    || ("CONFIRMED".equals(from) && "CANCELLED".equals(to))
                    || ("SHIPPING".equals(from) && "DELIVERED".equals(to));
        } else {
            allowed = ("PENDING".equals(from) && "CONFIRMED".equals(to))
                    || ("CONFIRMED".equals(from) && "SHIPPING".equals(to))
                    || ("PENDING".equals(from) && "CANCELLED".equals(to))
                    || ("CONFIRMED".equals(from) && "CANCELLED".equals(to));
        }
        if (!allowed) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Cannot change order from " + from + " to " + to);
        }

        String reason = null;
        if ("CANCELLED".equals(to)) {
            reason = req.getReason();
        }
        int updated = orderDao.updateStatus(orderId, from, to, reason);
        if (updated == 0) {
            throw new AppException(HttpStatus.CONFLICT, "Order status has just changed, please reload");
        }

        if ("CANCELLED".equals(to)) {
            refundOrder(order);
        }
        if ("DELIVERED".equals(to)) {
            payStore(order);
        }
        return toResponse(orderDao.findById(orderId));
    }

    // ---------- Automated process (see config/OrderAutoCancelJob) ----------

    public List<Long> findPendingOrderIdsCreatedBefore(LocalDateTime cutoff) {
        return orderDao.findPendingIdsCreatedBefore(cutoff);
    }

    // Cancel one order that is still PENDING. "where status = 'PENDING'" in the UPDATE: if the seller confirmed
    // it a moment ago, 0 rows change and nothing happens. Returns true when the order was cancelled.
    @Transactional
    public boolean autoCancel(Long orderId, String reason) {
        if (orderDao.updateStatus(orderId, "PENDING", "CANCELLED", reason) == 0) {
            return false;
        }
        refundOrder(orderDao.findById(orderId));
        return true;
    }

    // Cancelled order: return the money to the customer's wallet, then put the stock back.
    // Money first on purpose: placeOrder locks the customer's row before any variant row, so this method
    // takes its locks in the same order (user, then variants). With the opposite order, cancelling an order
    // while the same customer checked out the same variant made the two transactions wait for each other
    // (deadlock), and MySQL killed one of them with a 500.
    private void refundOrder(Order order) {
        BigDecimal total = toResponse(order).getTotalAmount();
        userDao.increaseBalance(order.getUserId(), total);
        addWalletTransaction(order.getUserId(), order.getOrderId(), total, "REFUND");
        for (OrderItem item : orderItemDao.findByOrderId(order.getOrderId())) {
            variantDao.increaseStock(item.getVariantId(), item.getQuantity());
        }
    }

    // Customer confirmed "received": the whole order total goes to the store owner's wallet
    private void payStore(Order order) {
        Store store = storeDao.findById(order.getStoreId());
        BigDecimal total = toResponse(order).getTotalAmount();
        userDao.increaseBalance(store.getOwnerId(), total);
        addWalletTransaction(store.getOwnerId(), order.getOrderId(), total, "INCOME");
    }

    private void addWalletTransaction(Long userId, Long orderId, BigDecimal amount, String type) {
        WalletTransaction t = new WalletTransaction();
        t.setUserId(userId);
        t.setOrderId(orderId);
        t.setAmount(amount);
        t.setType(type);
        walletTransactionDao.insert(t);
    }

    // Returns the order if the logged-in user may see it, otherwise 404 (do not reveal other people's orders)
    private Order getOwnedOrder(Long userId, String roleCode, Long orderId) {
        Order order = orderDao.findById(orderId);
        boolean owner = false;
        if (order != null) {
            if ("CUSTOMER".equals(roleCode)) {
                owner = order.getUserId().equals(userId);
            } else if ("SELLER".equals(roleCode)) {
                owner = order.getStoreId().equals(getSellerStoreId(userId));
            }
        }
        if (!owner) {
            throw new AppException(HttpStatus.NOT_FOUND, "Order not found");
        }
        return order;
    }

    private Long getSellerStoreId(Long sellerId) {
        Store store = storeDao.findByOwnerId(sellerId);
        if (store == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "You do not have a store yet");
        }
        return store.getStoreId();
    }

    // Same rule as the cart: product APPROVED and store ACTIVE
    private ProductVariant getAvailableVariant(Long variantId) {
        ProductVariant variant = variantDao.findById(variantId);
        if (variant == null) {
            throw new AppException(HttpStatus.BAD_REQUEST, "A product in your cart is no longer available");
        }
        Product product = productDao.findById(variant.getProductId());
        if (product == null || !"APPROVED".equals(product.getStatus())) {
            throw new AppException(HttpStatus.BAD_REQUEST, "A product in your cart is no longer available");
        }
        Store store = storeDao.findById(product.getStoreId());
        if (store == null || !"ACTIVE".equals(store.getStatus())) {
            throw new AppException(HttpStatus.BAD_REQUEST, "A store in your cart is no longer active");
        }
        return variant;
    }

    private OrderResponse toResponse(Order order) {
        List<OrderItemResponse> items = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        for (OrderItem item : orderItemDao.findByOrderId(order.getOrderId())) {
            OrderItemResponse r = toItemResponse(item);
            items.add(r);
            subtotal = subtotal.add(r.getLineTotal());
        }
        Store store = storeDao.findById(order.getStoreId());

        OrderResponse r = new OrderResponse();
        r.setOrderId(order.getOrderId());
        r.setStoreId(order.getStoreId());
        r.setStoreName(store.getName());
        r.setStatus(order.getStatus());
        r.setPaymentMethod(order.getPaymentMethod());
        r.setRecipientName(order.getRecipientName());
        r.setPhone(order.getPhone());
        r.setAddress(order.getAddress());
        r.setCancelReason(order.getCancelReason());
        r.setCreatedAt(order.getCreatedAt());
        r.setItems(items);
        r.setSubtotal(subtotal);
        r.setShippingFee(order.getShippingFee());
        r.setTotalAmount(subtotal.add(order.getShippingFee()));
        return r;
    }

    private OrderItemResponse toItemResponse(OrderItem item) {
        // IncludeDeleted: old orders must still show products the seller deleted later.
        // Names and price come from the snapshot in order_items, not from the product/variant now.
        ProductVariant variant = variantDao.findByIdIncludeDeleted(item.getVariantId());
        Product product = productDao.findByIdIncludeDeleted(variant.getProductId());

        OrderItemResponse r = new OrderItemResponse();
        r.setOrderItemId(item.getOrderItemId());
        r.setVariantId(variant.getVariantId());
        r.setProductId(product.getProductId());
        r.setProductName(item.getProductName());
        r.setVariantName(item.getVariantName());
        if (variant.getImageUrl() != null) {
            r.setImageUrl(variant.getImageUrl());
        } else {
            r.setImageUrl(product.getThumbnailUrl());
        }
        r.setPrice(item.getUnitPrice());
        r.setQuantity(item.getQuantity());
        r.setLineTotal(item.getUnitPrice().multiply(BigDecimal.valueOf(item.getQuantity())));
        r.setRating(item.getRating());
        return r;
    }
}
