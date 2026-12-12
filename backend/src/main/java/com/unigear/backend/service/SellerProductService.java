package com.unigear.backend.service;

import com.unigear.backend.dao.CategoryDao;
import com.unigear.backend.dao.ProductDao;
import com.unigear.backend.dao.ProductOptionDao;
import com.unigear.backend.dao.ProductVariantDao;
import com.unigear.backend.dao.StoreDao;
import com.unigear.backend.dto.request.ProductOptionRequest;
import com.unigear.backend.dto.request.ProductRequest;
import com.unigear.backend.dto.request.ProductUpdateRequest;
import com.unigear.backend.dto.request.VariantRequest;
import com.unigear.backend.dto.request.VariantUpdateRequest;
import com.unigear.backend.dto.response.ProductResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Product;
import com.unigear.backend.model.ProductOption;
import com.unigear.backend.model.ProductVariant;
import com.unigear.backend.model.Store;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Seller manages the products of his/her own store. The store always comes from the session, never from the URL. */
@Service
public class SellerProductService {
    // A new product waits for admin review (PATCH /api/v1/admin/products/{id}); customers see it once APPROVED
    private static final String NEW_PRODUCT_STATUS = "PENDING";
    // Same label ProductVariantDao gives a variant that has no options
    private static final String DEFAULT_VARIANT_LABEL = "Tiêu chuẩn";

    private final ProductDao productDao;
    private final ProductVariantDao variantDao;
    private final ProductOptionDao optionDao;
    private final StoreDao storeDao;
    private final CategoryDao categoryDao;
    private final ProductService productService;
    private final UploadService uploadService;

    public SellerProductService(ProductDao productDao, ProductVariantDao variantDao, ProductOptionDao optionDao,
                                StoreDao storeDao, CategoryDao categoryDao, ProductService productService,
                                UploadService uploadService) {
        this.productDao = productDao;
        this.variantDao = variantDao;
        this.optionDao = optionDao;
        this.storeDao = storeDao;
        this.categoryDao = categoryDao;
        this.productService = productService;
        this.uploadService = uploadService;
    }

    // ---------- Product ----------

    // GET: every product of my store (any status), newest first
    public List<ProductResponse> listMine(Long sellerId) {
        Store store = requireStore(sellerId);
        return productService.toListResponse(productDao.findByStoreIdForSeller(store.getStoreId()));
    }

    // GET one product of my store in any review status (PENDING ones too); a plain read, no row lock
    public ProductResponse getMine(Long sellerId, Long productId) {
        Store store = requireStore(sellerId);
        Product p = productDao.findById(productId);
        if (p == null || !p.getStoreId().equals(store.getStoreId())) {
            throw new AppException(HttpStatus.NOT_FOUND, "Product not found");
        }
        return productService.getByIdAnyStatus(productId);
    }

    // POST: product + option groups + variants in one go.
    // @Transactional: if one variant is wrong, nothing at all is saved
    @Transactional
    public ProductResponse create(Long sellerId, ProductRequest req) {
        Store store = requireActiveStore(sellerId);
        requireCategory(req.getCategoryId());
        // An uploaded image may only be used by the seller who uploaded it
        uploadService.requireUsableImage(sellerId, req.getThumbnailUrl());
        for (VariantRequest v : req.getVariants()) {
            uploadService.requireUsableImage(sellerId, v.getImageUrl());
        }

        // 1. The product row
        Product p = new Product();
        p.setStoreId(store.getStoreId());
        p.setCategoryId(req.getCategoryId());
        p.setName(req.getName().trim());
        p.setDescription(req.getDescription());
        p.setThumbnailUrl(req.getThumbnailUrl());
        p.setStatus(NEW_PRODUCT_STATUS);
        Long productId = productDao.insert(p);

        // 2. Option groups and their values, in the order the seller sent them
        List<ProductOptionRequest> optionRequests = req.getOptions();
        if (optionRequests == null) {
            optionRequests = new ArrayList<>();
        }
        Set<String> optionNames = new HashSet<>();
        for (int i = 0; i < optionRequests.size(); i++) {
            ProductOptionRequest o = optionRequests.get(i);
            String optionName = o.getName().trim();
            // lower case, because MySQL also sees "Màu sắc" and "màu sắc" as the same name
            if (!optionNames.add(optionName.toLowerCase())) {
                throw new AppException(HttpStatus.BAD_REQUEST, "Option '" + optionName + "' is duplicated");
            }
            Long optionId = optionDao.insertOption(productId, optionName, i);

            Set<String> values = new HashSet<>();
            for (int j = 0; j < o.getValues().size(); j++) {
                String value = o.getValues().get(j);
                if (value == null || value.isBlank()) {
                    throw new AppException(HttpStatus.BAD_REQUEST, "Option '" + optionName + "' has an empty value");
                }
                value = value.trim();
                if (value.length() > 100) {
                    throw new AppException(HttpStatus.BAD_REQUEST, "Option value must be at most 100 characters");
                }
                if (!values.add(value.toLowerCase())) {
                    throw new AppException(HttpStatus.BAD_REQUEST,
                            "Value '" + value + "' is duplicated in option '" + optionName + "'");
                }
                optionDao.insertValue(optionId, value, j);
            }
        }

        // 3. Variants. Read the groups back from the DB so we have their ids
        List<ProductOption> options = optionDao.findByProductId(productId);
        Set<String> usedKeys = new HashSet<>();
        for (VariantRequest v : req.getVariants()) {
            insertVariant(productId, options, v, usedKeys, false);
        }

        return productService.getByIdAnyStatus(productId);   // the seller sees it while it is PENDING too
    }

    // PUT: change the product information. Variants are changed with their own API
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ProductResponse update(Long sellerId, Long productId, ProductUpdateRequest req) {
        Product p = requireOwnProduct(sellerId, productId);
        requireCategory(req.getCategoryId());
        uploadService.requireUsableImage(sellerId, req.getThumbnailUrl());

        p.setCategoryId(req.getCategoryId());
        p.setName(req.getName().trim());
        p.setDescription(req.getDescription());
        p.setThumbnailUrl(req.getThumbnailUrl());
        productDao.update(p);
        // A rejected product goes back to the review queue once the seller has fixed it
        if ("REJECTED".equals(p.getStatus())) {
            productDao.updateStatus(productId, "REJECTED", "PENDING");
        }

        return productService.getByIdAnyStatus(productId);   // the seller sees it while it is PENDING too
    }

    // DELETE: soft delete the product and all of its variants
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(Long sellerId, Long productId) {
        requireOwnProduct(sellerId, productId);
        variantDao.softDeleteByProductId(productId);
        productDao.softDelete(productId);
    }

    // ---------- Variant ----------

    // POST: add one variant. A value that the group does not have yet (e.g. a new color) is created
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ProductResponse addVariant(Long sellerId, Long productId, VariantRequest req) {
        requireOwnProduct(sellerId, productId);   // locks the product row, see requireOwnProduct
        uploadService.requireUsableImage(sellerId, req.getImageUrl());

        // value_id keys of the variants that already exist, e.g. "12,40", to block duplicates
        Set<String> usedKeys = new HashSet<>(optionDao.findVariantValueKeys(productId));

        insertVariant(productId, optionDao.findByProductId(productId), req, usedKeys, true);
        return productService.getByIdAnyStatus(productId);   // the seller sees it while it is PENDING too
    }

    // PUT: change price / stock / image of one variant
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ProductResponse updateVariant(Long sellerId, Long productId, Long variantId, VariantUpdateRequest req) {
        requireOwnProduct(sellerId, productId);
        ProductVariant v = requireVariantOfProduct(productId, variantId);
        uploadService.requireUsableImage(sellerId, req.getImageUrl());

        v.setPrice(req.getPrice());
        v.setStock(req.getStock());
        v.setImageUrl(req.getImageUrl());
        variantDao.update(v);

        return productService.getByIdAnyStatus(productId);   // the seller sees it while it is PENDING too
    }

    // DELETE: soft delete one variant. The last variant cannot be deleted (delete the product instead).
    // @Transactional + the row lock in requireOwnProduct: two deletes at the same time run one after
    // the other, so the second one sees the new count (1) and is refused
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void deleteVariant(Long sellerId, Long productId, Long variantId) {
        requireOwnProduct(sellerId, productId);
        requireVariantOfProduct(productId, variantId);

        if (variantDao.findByProductId(productId).size() <= 1) {
            throw new AppException(HttpStatus.BAD_REQUEST,
                    "A product must keep at least one variant. Delete the product instead");
        }
        variantDao.softDelete(variantId);
    }

    // ---------- Helpers ----------

    /**
     * Checks the chosen values, then saves the variant and its links to the values.
     * options: the product's groups. usedKeys: value_id keys already taken, e.g. "12,40" (this method adds the new one).
     * Comparing value_ids (not the "A - B" label) is exact: values that contain " - " cannot collide.
     * allowNewValues: false when creating a product (values must be listed in "options"),
     *                 true when adding a variant later (a new value is created in the group).
     */
    private void insertVariant(Long productId, List<ProductOption> options, VariantRequest req,
                               Set<String> usedKeys, boolean allowNewValues) {
        Map<String, String> chosen = req.getOptions();
        if (chosen == null) {
            chosen = new HashMap<>();
        }
        if (chosen.size() != options.size()) {
            throw new AppException(HttpStatus.BAD_REQUEST,
                    "Each variant must choose exactly one value for each option: " + optionNames(options));
        }

        // Find (or create) the value_id for every group. key = value_ids joined by "," (for the duplicate check),
        // label = values joined by " - " (only for the error message), e.g. key "12,40", label "256GB - Đen"
        List<Long> valueIds = new ArrayList<>();
        StringBuilder key = new StringBuilder();
        StringBuilder label = new StringBuilder();
        for (ProductOption o : options) {
            String value = chosen.get(o.getName());
            if (value == null || value.isBlank()) {
                throw new AppException(HttpStatus.BAD_REQUEST, "Missing value for option '" + o.getName() + "'");
            }
            value = value.trim();

            Long valueId = optionDao.findValueId(o.getOptionId(), value);
            if (valueId == null) {
                if (!allowNewValues) {
                    throw new AppException(HttpStatus.BAD_REQUEST,
                            "Value '" + value + "' is not listed in option '" + o.getName() + "'");
                }
                if (value.length() > 100) {
                    throw new AppException(HttpStatus.BAD_REQUEST, "Option value must be at most 100 characters");
                }
                valueId = optionDao.insertValue(o.getOptionId(), value, optionDao.countValues(o.getOptionId()));
            }
            valueIds.add(valueId);

            if (key.length() > 0) {
                key.append(",");
                label.append(" - ");
            }
            key.append(valueId);
            label.append(value);
        }

        String labelText = label.toString();
        if (options.isEmpty()) {
            labelText = DEFAULT_VARIANT_LABEL;
        }
        if (!usedKeys.add(key.toString())) {
            throw new AppException(HttpStatus.CONFLICT, "Variant '" + labelText + "' already exists");
        }

        ProductVariant v = new ProductVariant();
        v.setProductId(productId);
        v.setPrice(req.getPrice());
        v.setStock(req.getStock());
        v.setImageUrl(req.getImageUrl());
        Long variantId = variantDao.insert(v);

        // options and valueIds have the same order, so index i of both belongs to the same group
        for (int i = 0; i < options.size(); i++) {
            optionDao.insertVariantValue(variantId, options.get(i).getOptionId(), valueIds.get(i));
        }
    }

    private String optionNames(List<ProductOption> options) {
        if (options.isEmpty()) {
            return "(none)";
        }
        StringBuilder names = new StringBuilder();
        for (ProductOption o : options) {
            if (names.length() > 0) {
                names.append(", ");
            }
            names.append(o.getName());
        }
        return names.toString();
    }

    // The seller's store, any status (for reading)
    private Store requireStore(Long sellerId) {
        Store store = storeDao.findByOwnerId(sellerId);
        if (store == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "You do not have a store yet");
        }
        return store;
    }

    // The seller's store, and it must be ACTIVE (approved by admin) to change products
    private Store requireActiveStore(Long sellerId) {
        Store store = requireStore(sellerId);
        if (!"ACTIVE".equals(store.getStatus())) {
            throw new AppException(HttpStatus.FORBIDDEN, "Your store is not active");
        }
        return store;
    }

    // The product must exist, not be deleted, and belong to the seller's store.
    // Another seller's product gives 404 (not 403), so nobody can guess which ids exist.
    // findByIdForUpdate locks the product row: every caller is @Transactional, so the lock is held
    // until the end of the action and two changes to the same product never run at the same time.
    // Callers use READ_COMMITTED: after waiting for the lock, the next SELECTs see what the other
    // request just committed (MySQL's default REPEATABLE_READ would keep showing the old data)
    private Product requireOwnProduct(Long sellerId, Long productId) {
        Store store = requireActiveStore(sellerId);
        Product p = productDao.findByIdForUpdate(productId);
        if (p == null || !p.getStoreId().equals(store.getStoreId())) {
            throw new AppException(HttpStatus.NOT_FOUND, "Product not found");
        }
        return p;
    }

    private ProductVariant requireVariantOfProduct(Long productId, Long variantId) {
        ProductVariant v = variantDao.findById(variantId);
        if (v == null || !v.getProductId().equals(productId)) {
            throw new AppException(HttpStatus.NOT_FOUND, "Variant not found");
        }
        return v;
    }

    private void requireCategory(Long categoryId) {
        if (categoryDao.findById(categoryId) == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "Category not found");
        }
    }
}
