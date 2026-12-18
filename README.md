# UniGear – High-end gadget marketplace

UniGear is a multi-vendor e-commerce web application for high-end gadgets (phones, laptops, audio, cameras,
accessories). Shops sell through their own store; customers browse, filter, chat with shops or an AI sales
advisor, and pay with an in-app wallet; admins approve shops and products, manage accounts and money, and
handle complaints.

Course project for **IT093IU – Web Application Development**, team **T03**.

| Member | Student ID | Main part |
|---|---|---|
| Nguyễn Khang Vỹ | ITITWE24075 | AI chatbot, customer–shop chat, complaints, admin & profile, search/paging, seed data, code review, deployment |
| Huỳnh Nguyễn Ngọc Quang | ITITWE24066 | Spring Boot setup, database schema, auth & sessions, products, cart, orders & wallet, seller product management |
| Phạm Nguyễn Phúc An | ITITWE24030 | UI/UX design and frontend |

- **Live demo:** https://unigear.khangvy.id.vn
- **Repository:** https://github.com/nguyenkhangvy/E-commercial

## Features

| Role | What it can do |
|---|---|
| Guest | Browse and search products (multi-field search, 7 filters, multi-column sort, paging), view shops, ask the AI advisor |
| Customer | Register, profile and password, addresses, cart, checkout paid by wallet (one order per shop), cancel or confirm delivery, chat with shops, complaints |
| Seller | Manage own products and variants (option groups such as Version × Color), process orders (confirm, ship), wallet history, chat with customers |
| Admin | Approve / suspend shops, review products (approve, reject, hide), lock / unlock accounts, categories, adjust wallets, follow all orders, resolve complaints with an audited view of the related chat |

Advanced features: **AI sales advisor** (Gemini with function calling over the live catalog, rate limited),
**in-app messaging** customer ↔ shop (read / unread, idempotent send), **image upload** (content check, size
limits, ownership, storage management), **search with filters, sorting and paging**, and an **automated job** that
cancels and refunds orders a shop has not confirmed within 48 hours, **1–5 star ratings** after delivery,
an **audit trail** of admin actions, an admin **wallet ledger** and **email notifications** (order placed,
shop approved / sent back).

Business rules: stock can never go negative, wallet balance can never go negative, money and stock are restored on
cancellation, order status workflow (PENDING → CONFIRMED → SHIPPING → DELIVERED, or CANCELLED), shop and product
approval workflows, row locks against double checkout, snapshot of name and price in every order line.

## Technology stack

| Layer | Technology | Version |
|---|---|---|
| Backend | Java, Spring Boot (Web MVC, JDBC `JdbcTemplate`, Bean Validation) | Java 17, Spring Boot 4.1.2 |
| Database | MySQL (InnoDB, utf8mb4) | 8.0 or newer (developed on 8.4) |
| Security | BCrypt from `spring-security-crypto`, server-side sessions | 7.1 (managed by Spring Boot) |
| Rate limiting | Bucket4j | 8.23.0 |
| AI | Google Gemini through its OpenAI-compatible Chat Completions API | model `gemini-3.1-flash-lite` |
| Frontend | HTML, CSS, JavaScript (`fetch`), light/dark theme with CSS variables, served by Spring Boot | – |
| Build | Maven Wrapper (`mvnw`) | Maven 3.10.1 |

## Repository layout

```
backend/                 Spring Boot application (controller → service → dao layers)
  src/main/java/...      controllers, services, DAOs (JdbcTemplate + RowMappers), DTOs, chat (AI advisor)
  src/main/resources/    application.properties, static pages
  .env.example           environment variables to copy into .env
docs/
  database/unigear.sql   schema (19 tables, constraints, indexes)
  database/seed.sql      sample data (108 products, 331 variants, 3 roles, test accounts)
  database/UniGear_ERD.png  entity-relationship diagram
  planning/api-test-*.py end-to-end API test scripts
  API.md                 REST API reference
  DEPLOYMENT.md          deployment guide
  CONTRIBUTING.md        coding standards and Git workflow
```

## Prerequisites

- JDK 17 or newer
- MySQL 8.0 or newer (and the `mysql` command line client for the test scripts)
- Python 3.10+ (only for the API test scripts)
- Git

## Run locally

1. **Database** – `unigear.sql` drops and recreates the `unigear` database, so run it as MySQL **root**,
   then create the application user and load the sample data:
   ```bash
   mysql -u root -p < docs/database/unigear.sql
   mysql -u root -p -e "CREATE USER 'unigear_dev'@'localhost' IDENTIFIED BY '<choose a password>';
                        GRANT ALL PRIVILEGES ON unigear.* TO 'unigear_dev'@'localhost';"
   mysql -u root -p --default-character-set=utf8mb4 unigear < docs/database/seed.sql
   ```
2. **Environment variables** – copy `backend/.env.example` to `backend/.env` and fill in the values
   (the file is git-ignored; never commit it).
3. **Start the backend**
   ```bash
   cd backend
   ./mvnw spring-boot:run          # Windows: mvnw.cmd spring-boot:run
   ```
   Open http://localhost:8081/unigear/ : the web UI from `frontend/` is packaged into the jar and served on the
   same origin as the API (`/unigear/api/v1`). One login page for all roles; a light/dark switch sits bottom right.

### Environment variables

| Name | Required | Default | Meaning |
|---|---|---|---|
| `DB_URL` | no | `jdbc:mysql://localhost:3306/unigear` | JDBC URL of the database |
| `DB_USERNAME` | no | `unigear_dev` | database user |
| `DB_PASSWORD` | yes | – | database password |
| `OPENAI_API_KEY` | for the AI advisor | – | API key of the AI provider (a Gemini key here) |
| `OPENAI_BASE_URL` | for the AI advisor | `https://api.openai.com/v1` | `https://generativelanguage.googleapis.com/v1beta/openai` for Gemini |
| `OPENAI_MODEL` | for the AI advisor | `gpt-4o-mini` | e.g. `gemini-3.1-flash-lite` |
| `CORS_ALLOWED_ORIGINS` | no | `http://localhost:5173,http://localhost:3000` | only needed if the frontend runs on another origin |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | no | empty (email off) | Gmail address + Google App password for order / shop emails |
| `UPLOADS_DIR` | no | `uploads` (relative to where the app starts) | folder for uploaded images |
| `ORDERS_AUTO_CANCEL_AFTER_HOURS` | no | `48` | unconfirmed orders older than this are cancelled and refunded |

## Test accounts (from `seed.sql`)

All accounts use the password **`Demo123!`**.

| Role | Email |
|---|---|
| Admin | `admin@unigear.test` |
| Seller | `seller1@unigear.test` … `seller5@unigear.test` (seller5's shop is waiting for approval) |
| Customer | `customer1@unigear.test` … `customer4@unigear.test` |

Customers start with an empty wallet: log in as admin and add money with
`POST /api/v1/admin/users/{id}/wallet-transactions` before trying checkout.

## Tests

```bash
cd backend && ./mvnw test        # unit tests (chat tools, rate limiter, Spring context)
```

End-to-end API scripts (backend running on port 8081, seed loaded, `mysql` on PATH):

```bash
export MYSQL_PWD=<db password>     # used by the scripts for setup and for SQL cross-checks
python docs/planning/api-test-admin-profile.py   # 40 checks: admin, profile, password, addresses
python docs/planning/api-test-chat.py            # 26 checks: customer–shop chat
python docs/planning/api-test-complaints.py      # 25 checks: complaints and audited chat view
python docs/planning/api-test-orders.py          # 21 checks: checkout, wallet, status workflow
python docs/planning/api-test-review-fixes.py    # 25 checks: lock order, sold-out message, product review
python docs/planning/api-test-search.py          # 54 checks: search, filters, sorting, paging
python docs/planning/api-test-shop-review.py     # 21 checks: shop review with a reason, wallet reasons, rated order lines
python docs/planning/api-test-upload.py          # 23 checks: image upload, validation, ownership (needs Pillow)
# start the backend with ORDERS_AUTO_CANCEL_CHECK_EVERY_MS=2000 ORDERS_AUTO_CANCEL_INITIAL_DELAY_MS=2000 first:
python docs/planning/api-test-auto-cancel.py     # 10 checks: automated cancel + refund, cookie flags
```

## Known limitations

- The frontend is being finished; the backend API is complete for the features above.
- Payment uses the in-app demo wallet only (no real payment gateway).
- CSRF protection relies on the session cookie settings; there is no CSRF token yet.
- Wallet history is not paged; the reason of an admin wallet adjustment is kept in the audit trail, not in the wallet line.
- There is no "forgot password" flow; a logged-in user changes the password on the profile page.
- Returns after delivery are not supported (team scope: no refund flow after delivery).
- The AI advisor depends on the free Gemini tier and can answer slowly when the service is busy.

## Documentation

- [docs/API.md](docs/API.md) – endpoints, parameters, examples, error format
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) – how to deploy on a Linux server
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) – coding standards and Git workflow

## Screenshots

Screenshots of the main screens will be added to `docs/screenshots/` with the frontend.

Product names, prices and images in the sample data come from cellphones.com.vn and are used for study only.
