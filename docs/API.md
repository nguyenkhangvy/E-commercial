# UniGear REST API

Base URL: `http://localhost:8081/unigear/api/v1` (production: `https://<your-domain>/unigear/api/v1`).
All bodies are JSON (`Content-Type: application/json`).

## Conventions

**Authentication.** Session based. `POST /sessions` sets the session cookie (`JSESSIONID`); later requests send it
back automatically. The session id is renewed at login (session fixation) and expires after 30 minutes of
inactivity.

| Code | Meaning |
|---|---|
| 401 | not logged in |
| 403 | logged in, but the role is not allowed (or the account is disabled) |
| 404 | not found, **or** it belongs to someone else (ids of other users' data are never confirmed) |
| 409 | the resource changed at the same moment (e.g. two admins approving the same product) |

**Errors** always have the same shape:

```json
{ "error": "Bad Request", "details": ["minPrice must not be greater than maxPrice"] }
```

**Lists with paging.** `page` (from 1), `size` (10, 20, 50 or 100; default 20) and
`sort=field:asc|desc[,field:asc|desc…]` (allowed fields are listed for each endpoint). The body is a JSON array;
the totals are in response headers:

| Header | Example |
|---|---|
| `X-Total-Count` | `156` |
| `X-Page` / `X-Page-Size` / `X-Total-Pages` | `2` / `20` / `8` |
| `X-Result-Range` | `21-40` → "Showing 21–40 of 156" |

## Sessions and accounts

| Method | Path | Who | Body / notes |
|---|---|---|---|
| POST | `/users` | guest | register a customer: `{email, password, fullName, phone}` → 201 |
| POST | `/sessions` | guest | log in: `{email, password}` → 200 with the user |
| GET | `/sessions/me` | logged in | current user |
| DELETE | `/sessions` | logged in | log out → 204 |
| GET | `/users/me` | logged in | profile (balance included) |
| PATCH | `/users/me` | logged in | `{fullName, phone}` |
| PATCH | `/users/me/password` | logged in | `{oldPassword, newPassword}` (BCrypt check of the old one) |
| GET / POST | `/addresses` | customer | list / add `{province, district, ward, detail, isDefault}` |
| PUT / DELETE | `/addresses/{id}` | customer | own addresses only (others → 404) |

## Catalog

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/categories`, `/categories/{id}` | anyone | |
| GET | `/products` | anyone | APPROVED products of ACTIVE shops, with filters below |
| GET | `/products/{id}` | anyone | detail with option groups and variants (price, stock, image, options) |
| GET | `/stores`, `/stores/{id}`, `/stores/{id}/products` | anyone | active shops |

`GET /products` filters: `q` (product name, description, category name, store name), `categoryId`, `storeId`,
`minPrice`, `maxPrice` (some variant inside the range), `inStock` (`true`/`false`), `minRating` (average review
stars at least this, 1-5), `option` (an option value such as `Đen` or `256GB`). Sort fields: `name`, `price` (lowest
variant price), `createdAt`, `sold` (units in orders that were not cancelled), `rating` (average stars; products with
no review come last when sorted `desc`).

```
GET /products?q=sony&minPrice=5000000&maxPrice=10000000&inStock=true&sort=price:asc,name:asc&page=1&size=20
```

## Seller: products and variants

| Method | Path | Notes |
|---|---|---|
| POST | `/stores/register` | guest opens a shop: `{account: {email, password, fullName, phone}, name, phone, address}` → 201, shop `PENDING` |
| GET | `/stores/me` | own shop in any status; `reviewReason` says why a SUSPENDED shop was sent back or locked |
| PUT | `/stores/me` | `{name, phone, address}`; a SUSPENDED shop goes back to the review queue (`PENDING`) |
| GET | `/stores/me/products` | own products in every status (PENDING, APPROVED, REJECTED, HIDDEN) |
| POST | `/products` | create product + option groups + variants in one transaction → 201, status `PENDING` |
| PUT | `/products/{id}` | `{categoryId, name, description, thumbnailUrl}`; a REJECTED product goes back to PENDING |
| DELETE | `/products/{id}` | soft delete the product and its variants → 204 |
| POST | `/products/{id}/variants` | add a variant; a new option value (e.g. a new color) is created; duplicates → 409 |
| PUT | `/products/{id}/variants/{variantId}` | `{price, stock, imageUrl}` |
| DELETE | `/products/{id}/variants/{variantId}` | soft delete; the last variant cannot be deleted |

```json
POST /products
{
  "categoryId": 1, "name": "iPhone 17 Pro Max", "description": "…", "thumbnailUrl": "/unigear/images/products/3.jpg",
  "options": [ {"name": "Phiên bản", "values": ["256GB", "512GB"]}, {"name": "Màu sắc", "values": ["Bạc", "Cam"]} ],
  "variants": [
    {"price": 37990000, "stock": 10, "options": {"Phiên bản": "256GB", "Màu sắc": "Bạc"}},
    {"price": 43990000, "stock": 5,  "options": {"Phiên bản": "512GB", "Màu sắc": "Cam"}}
  ]
}
```

## Seller: image upload

| Method | Path | Notes |
|---|---|---|
| POST | `/uploads/images` | `multipart/form-data`, image in the field `file` → 201 `{fileId, url, contentType, sizeBytes, width, height, createdAt}` |
| GET | `/uploads/images` | own images, newest first |
| DELETE | `/uploads/images/{fileId}` | 204; 409 while a product or variant uses the image; another seller's image → 404 |

Rules: JPEG or PNG only, at most 5 MB (413 above) and 40 megapixels. The type is read from the file's first bytes and
the header must parse; the file name and `Content-Type` sent by the browser are ignored (400 for a renamed or broken
file). Files get a random name and are served at `GET /unigear/uploads/images/{name}`. Put the returned `url` in
`thumbnailUrl` / `imageUrl`; using an uploaded image of another seller returns 400.

## Cart, orders and wallet

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/cart/items` | customer | cart with selected flag and totals |
| POST | `/cart/items` | customer | `{variantId, quantity}` |
| PATCH | `/cart/items/{variantId}` | customer | `{quantity, selected}` |
| DELETE | `/cart/items/{variantId}` | customer | |
| POST | `/orders` | customer | checkout the selected items: `{recipientName, phone, address}` → 201, one order per shop, paid from the wallet |
| GET | `/orders` | customer, seller | own orders (customer) or own shop's orders (seller), with filters below |
| GET | `/orders/{id}` | owner customer or seller | |
| PATCH | `/orders/{id}` | see workflow | `{status, reason}` |
| GET | `/wallet` | logged in | balance and history (PAYMENT, REFUND, INCOME, ADMIN_ADJUST) |

Every order line has `rating`: the stars the customer gave it, or `null`.

Order workflow: seller `PENDING → CONFIRMED → SHIPPING`; customer `SHIPPING → DELIVERED` (the shop is paid then);
customer cancels `PENDING` or `CONFIRMED`, seller cancels before shipping. Cancelling refunds the wallet and
restores stock.

Order list filters: `status`, `from`, `to` (`yyyy-MM-dd`), `minTotal`, `maxTotal`, `q` (recipient, phone or order
id), `storeId`. Sort fields: `createdAt`, `total`, `status`.

```json
POST /orders  → 201
[ { "orderId": 31, "storeId": 2, "storeName": "…", "status": "PENDING", "paymentMethod": "E_WALLET",
    "recipientName": "…", "phone": "0912000002", "address": "…", "createdAt": "2026-12-12T16:20:54",
    "subtotal": 33990000, "shippingFee": 30000, "totalAmount": 34020000,
    "items": [ {"variantId": 146, "productId": 3, "productName": "iPhone 17 Pro Max", "variantName": "256GB - Bạc",
                "price": 33990000, "quantity": 1, "lineTotal": 33990000} ] } ]
```

## Messaging and AI advisor

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/conversations` | customer, seller | conversation list with last message and unread count |
| POST | `/conversations` | customer | open (or reuse) the conversation with a shop: `{storeId}` |
| GET | `/conversations/{id}/messages?afterId=` | participants | new messages since `afterId` (polling); marks them read |
| POST | `/conversations/{id}/messages` | participants | `{content, clientMessageId}`; the same `clientMessageId` sent twice is stored once |
| POST | `/chat` | anyone | AI advisor: `{"messages": [{"role": "user", "content": "Tai nghe chống ồn dưới 5 triệu?"}]}`; 10 messages per minute per IP |

## Complaints

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/complaints` | customer | `{reason, orderId?, storeId?}` |
| GET | `/complaints`, `/complaints/{id}` | customer | own complaints and the admin's answer |
| GET | `/admin/complaints?status=` | admin | queue |
| POST | `/admin/complaints/{id}/resolve` | admin | `{status: APPROVED or REJECTED, adminNote}`; only once |
| GET | `/admin/complaints/{id}/conversation` | admin | read-only view of the related customer–shop chat; every view is logged |
| GET | `/admin/complaints/{id}/conversation/views` | admin | who viewed that chat and when |

## Admin

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/users` | filters `q`, `role`, `status`, `minBalance`, `maxBalance`; sort `id`, `name`, `email`, `balance` |
| PATCH | `/admin/users/{id}` | `{status: ACTIVE or DISABLED}` (not yourself) |
| GET | `/admin/users/{id}/wallet` | wallet of any user |
| POST | `/admin/users/{id}/wallet-transactions` | `{amount, reason?}` (negative takes money; balance never below 0; the reason is kept in the audit trail) → 201 |
| GET | `/admin/stores?status=` | shops with `ownerId` and `reviewReason` |
| PATCH | `/admin/stores/{id}` | `{status, reason?}`: `PENDING → ACTIVE / SUSPENDED`, `ACTIVE ↔ SUSPENDED`; the reason goes to the audit trail, the seller's page and the email |
| GET | `/admin/products` | the product filters above plus `status` |
| GET | `/admin/products/{id}` | detail in any status |
| PATCH | `/admin/products/{id}` | `PENDING → APPROVED / REJECTED`, `APPROVED → HIDDEN`, `HIDDEN → APPROVED`; concurrent change → 409 |
| GET | `/admin/orders` | every order; order filters plus `userId` |
| POST / PUT / DELETE | `/categories`, `/categories/{id}` | delete is refused while products use the category |
