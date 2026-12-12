drop database if exists unigear;
create database unigear
  character set utf8mb4
  collate utf8mb4_unicode_ci;
use unigear;

CREATE TABLE roles (
  role_id   INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(50) NOT NULL
);

create table users (
    user_id    bigint        not null auto_increment primary key,
    role_id int not null, 
    email      varchar(255)  not null unique,
    password   varchar(255)  not null,
    full_name  varchar(100)  not null,
    phone      varchar(20)   null,
    status     enum('ACTIVE','DISABLED') not null default 'ACTIVE',
    balance    decimal(15,2) not null default 0 check (balance >= 0),
    foreign key (role_id) references roles(role_id)
);

create table addresses (
    address_id  bigint auto_increment primary key,
    user_id     bigint not null,
    province    varchar(100) not null,
    district    varchar(100) not null,
    ward        varchar(100) not null,
    detail      varchar(255) not null,
    is_default  boolean not null default false,
    foreign key (user_id) references users(user_id)
);

create table stores (
    store_id       bigint auto_increment primary key,
    owner_id       bigint not null unique,
    name           varchar(150) not null,
    phone          varchar(20) not null,
    store_address  varchar(255) not null,
    logo_url       varchar(500),
    status         enum('PENDING','ACTIVE','SUSPENDED') not null default 'PENDING',
    foreign key (owner_id) references users(user_id)
);

create table categories (
    category_id  bigint auto_increment primary key,
    name         varchar(150) not null
);

create table products (
    product_id     bigint auto_increment primary key,
    category_id    bigint not null,
    store_id       bigint not null,
    name           varchar(200) not null,
    description    text,
    thumbnail_url  varchar(500),
    status         enum('PENDING','APPROVED','REJECTED','HIDDEN') not null default 'PENDING',
    created_at     datetime not null default current_timestamp,
    deleted_at     datetime,
    foreign key (store_id)    references stores(store_id),
    foreign key (category_id) references categories(category_id)
);

create table product_variants (
    variant_id  bigint auto_increment primary key,
    product_id  bigint not null,
    price       decimal(15,2) not null check (price >= 0),
    stock       int not null default 0 check (stock >= 0),
    image_url   varchar(500),
    deleted_at  datetime,
    foreign key (product_id) references products(product_id)
);

-- Variant options (Shopee-style "phân loại"): a product declares option groups
-- (e.g. "Phiên bản", "Màu sắc"), each group has values, and every variant picks
-- exactly one value per group. The variant label (e.g. "256GB - Đen") is computed from
-- these tables when reading (ProductVariantDao), so it is not stored twice.
create table product_options (
    option_id   bigint auto_increment primary key,
    product_id  bigint not null,
    name        varchar(50) not null,
    sort_order  int not null default 0,
    unique (product_id, name),
    foreign key (product_id) references products(product_id)
);

create table product_option_values (
    value_id    bigint auto_increment primary key,
    option_id   bigint not null,
    value       varchar(100) not null,
    sort_order  int not null default 0,
    unique (option_id, value),
    unique (value_id, option_id),            -- target of the composite FK below
    foreign key (option_id) references product_options(option_id)
);

create table variant_option_values (
    variant_id  bigint not null,
    option_id   bigint not null,
    value_id    bigint not null,
    primary key (variant_id, option_id),     -- one value per option group for each variant
    foreign key (variant_id) references product_variants(variant_id),
    foreign key (value_id, option_id) references product_option_values(value_id, option_id)
);

create table cart_items (
    user_id      bigint not null,
    variant_id   bigint not null,
    quantity     int not null default 1 check (quantity > 0),
    is_selected  boolean not null default false,
    primary key (user_id, variant_id),
    foreign key (user_id)    references users(user_id),
    foreign key (variant_id) references product_variants(variant_id)
);

create table orders (
    order_id        bigint auto_increment primary key,
    user_id         bigint not null,
    store_id        bigint not null,
    status          enum('PENDING','CONFIRMED','SHIPPING','DELIVERED','CANCELLED') not null default 'PENDING',
    payment_method  enum('COD','CREDIT_CARD','DEBIT_CARD','BANK_TRANSFER','E_WALLET') not null,
    shipping_fee    decimal(15,2) not null default 0 check (shipping_fee >= 0),
    recipient_name  varchar(100) not null,
    phone           varchar(20) not null,
    address         varchar(500) not null,
    cancel_reason   varchar(500),
    created_at      datetime not null default current_timestamp,
    foreign key (user_id)  references users(user_id),
    foreign key (store_id) references stores(store_id)
);

create table order_items (
    order_item_id  bigint auto_increment primary key,
    variant_id     bigint not null,
    order_id       bigint not null,
    quantity       int not null check (quantity > 0),
    -- snapshot at checkout time: later edits to the variant/price must not change old orders
    product_name   varchar(255) not null,
    variant_name   varchar(255) not null,
    unit_price     decimal(15,2) not null check (unit_price >= 0),
    unique (order_id, variant_id),
    foreign key (variant_id) references product_variants(variant_id),
    foreign key (order_id)   references orders(order_id)
);

create table reviews (
    review_id      bigint auto_increment primary key,
    order_item_id  bigint not null unique,
    rating         tinyint not null check (rating between 1 and 5),
    comment        varchar(1000),
    created_at     datetime not null default current_timestamp,
    foreign key (order_item_id) references order_items(order_item_id)
);

create table wallet_transactions (
    transaction_id  bigint auto_increment primary key,
    user_id         bigint not null,
    order_id        bigint,
    amount          decimal(15,2) not null,
    type            enum('PAYMENT','INCOME','REFUND','ADMIN_ADJUST','DEPOSIT','WITHDRAW') not null,
    created_at      datetime not null default current_timestamp,
    foreign key (user_id)  references users(user_id),
    foreign key (order_id) references orders(order_id)
);

create table chat_rooms (
    chat_room_id         bigint auto_increment primary key,
    customer_id          bigint not null,
    store_id             bigint not null,
    customer_deleted_at  datetime,
    seller_deleted_at    datetime,
    unique (customer_id, store_id),
    foreign key (customer_id) references users(user_id),
    foreign key (store_id)    references stores(store_id)
);

create table messages (
    message_id    bigint auto_increment primary key,
    chat_room_id  bigint not null,
    sender_side   enum('CUSTOMER','STORE') not null,
    content       varchar(2000) not null,
    sent_at       datetime not null default current_timestamp,
    is_read       boolean not null default false,
    -- id generated by the browser for each message; a retried send reuses it, so it is stored once
    client_message_id  varchar(36),
    unique (chat_room_id, client_message_id),
    index (chat_room_id, sent_at),
    foreign key (chat_room_id) references chat_rooms(chat_room_id)
);

create table complaints (
    complaint_id  bigint auto_increment primary key,
    user_id       bigint not null,                 -- customer who sent it
    store_id      bigint,                          -- shop it is about (lets Admin open the related chat)
    order_id      bigint unique,                   -- optional: "tham chiếu đơn khi có"
    reason        varchar(1000) not null,
    status        enum('PENDING','APPROVED','REJECTED') not null default 'PENDING',
    admin_note    varchar(1000),
    resolved_by   bigint,                          -- admin who resolved it
    created_at    datetime not null default current_timestamp,
    resolved_at   datetime,
    foreign key (user_id)     references users(user_id),
    foreign key (store_id)    references stores(store_id),
    foreign key (order_id)    references orders(order_id),
    foreign key (resolved_by) references users(user_id)
);

-- Audit: every time an Admin opens the chat related to a complaint, one row is written
create table complaint_chat_views (
    view_id       bigint auto_increment primary key,
    complaint_id  bigint not null,
    admin_id      bigint not null,
    chat_room_id  bigint,                          -- null if the customer never chatted with that shop
    viewed_at     datetime not null default current_timestamp,
    foreign key (complaint_id) references complaints(complaint_id),
    foreign key (admin_id)     references users(user_id),
    foreign key (chat_room_id) references chat_rooms(chat_room_id)
);

-- Images uploaded by sellers. The file is on disk under a random name; this row remembers who owns it,
-- so only the owner can use it in a product or delete it.
create table uploaded_files (
    file_id       bigint auto_increment primary key,
    owner_id      bigint not null,
    file_name     varchar(100) not null unique,      -- random name on disk, e.g. 3f2c...e1.png
    content_type  varchar(30) not null check (content_type in ('image/jpeg', 'image/png')),
    size_bytes    int not null check (size_bytes > 0 and size_bytes <= 5242880),
    width         int not null check (width > 0),
    height        int not null check (height > 0),
    created_at    datetime not null default current_timestamp,
    foreign key (owner_id) references users(user_id)
);

-- Audit trail: who did which admin action on what, and when
create table audit_logs (
    log_id        bigint auto_increment primary key,
    actor_id      bigint not null,
    action        varchar(100) not null,               -- e.g. STORE_APPROVED, PRODUCT_REJECTED, WALLET_ADJUST
    reference_id  varchar(100) not null,               -- e.g. STORE-5, PRODUCT-135, USER-10
    detail        varchar(500),
    created_at    datetime not null default current_timestamp,
    foreign key (actor_id) references users(user_id)
);

-- Indexes for the list filters and sorts (search, paging, dashboards). Foreign key columns already get an
-- index from InnoDB; these composite ones follow the WHERE + ORDER BY of the most used queries.
create index idx_products_status_created on products (status, created_at);       -- public list: APPROVED, newest
create index idx_variants_product_price  on product_variants (product_id, price); -- price range filter, min price
create index idx_orders_user_created     on orders (user_id, created_at);         -- customer: my orders, newest
create index idx_orders_store_status     on orders (store_id, status, created_at);-- seller: orders by status
create index idx_orders_status_created   on orders (status, created_at);          -- admin filter, auto-cancel job
create index idx_users_role_status       on users (role_id, status);              -- admin user list filters
create index idx_wallet_user_created     on wallet_transactions (user_id, created_at); -- wallet history
create index idx_complaints_status       on complaints (status, created_at);      -- admin complaint queue
create index idx_uploads_owner_created on uploaded_files (owner_id, created_at);  -- my images, newest
create index idx_audit_created on audit_logs (created_at);                       -- newest first
