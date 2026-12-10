# RASORAA — Backend Architecture, API & Developer Handover Guide

## 1. Architecture Overview

- **Backend Framework:** NestJS (modular TypeScript architecture under `backend/src/`)
- **ORM & Database:** Prisma ORM + PostgreSQL (Supabase)
- **Frontend:** React + Vite + Tailwind CSS (`src/`), proxying `/api/*` via `vercel.json` to the Render backend in production
- **Security & Reliability:**
  - Role-based access control (`JwtAuthGuard`, `RolesGuard`, `@Roles(UserRole.STAFF, UserRole.ADMIN)`) with HTTP-only session cookies
  - Global DTO validation (`ValidationPipe` with `whitelist: true` and `forbidNonWhitelisted: true`)
  - API rate limiting & security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) in `backend/src/main.ts`
  - Idempotent order creation (`Idempotency-Key` header)
  - Atomic conditional database updates (`updateMany` where `paymentStatus != PAID`) to prevent duplicate payments and double-invoicing

---

## 2. Modular Folder Structure

```text
backend/
├── prisma/schema.prisma          # Database models, indexes, enums
├── src/
│   ├── main.ts                   # Bootstrap, CORS, security headers, rate limiter
│   ├── app.module.ts             # Root NestJS module
│   ├── auth/                     # Admin/Staff login, OTP auth, JWT & Role guards
│   ├── menu/                     # Public menu, item availability, showcase, tax config
│   ├── orders/                   # Order creation, GST billing utils, status tracking, PhonePe PG
│   ├── reservations/             # Table reservation suite
│   ├── staff/                    # Protected Admin CRUD (Orders, Menu, Carousels, Tables, GST Settings, Invoices, Refunds)
│   └── prisma/                   # PrismaService lifecycle
```

---

## 3. Core Database Models (`backend/prisma/schema.prisma`)

- **`MenuCategory` & `MenuItem`:** Stores menu sections, pricing (`currentPricePaise`), availability (`isAvailable`), sorting (`sortOrder`), and `MenuPriceHistory`.
- **`RestaurantTable`:** Table QR identifiers (`T01`–`T12`), capacities, active flags.
- **`Order` & `OrderItem`:** Preserves item prices, `subtotalPaise`, `discountPaise`, `serviceChargePaise`, `gstRateBps`, `cgstPaise`, `sgstPaise`, `taxPaise`, and `totalPaise` at order time.
- **`OrderStatusHistory`:** Timestamped audit trail of every status change (`CREATED` → `CONFIRMED` → `PREPARING` → `READY` → `COMPLETED`).
- **`Payment` & `PaymentEvent`:** Payment attempts, provider transaction IDs, and immutable webhook/capture/refund event logs.
- **`RestaurantSettings`:** Configurable GST/CGST/SGST rates (in basis points), service charge, legal name, address, GSTIN, and invoice prefix.
- **`Invoice`:** Permanent sequential tax invoices (`INV-YYYY-NNNNN`) linked 1:1 to `Order`.
- **`ShowcaseCard`:** Hero & Visual Chronicles gallery cards synced live to the main website.

---

## 4. REST API Reference

### Public Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/menu` | Active categories & dishes (with `isAvailable` flag) |
| `GET` | `/api/menu/tax-config` | Current configurable GST & restaurant billing settings |
| `GET` | `/api/showcase?placement=HERO\|GALLERY` | Hero or Visual Chronicles carousel cards |
| `POST` | `/api/orders` | Create dine-in/QR order (`Idempotency-Key` supported, computes GST) |
| `GET` | `/api/orders/:id/status` | Live order status, `statusHistory`, GST breakup, `payments`, & `invoice` |
| `POST` | `/api/orders/:id/phonepe/initiate` | Initiate PhonePe `PAY_PAGE` (or Sandbox Demo if keys unset) |
| `POST` | `/api/orders/:id/phonepe/verify` | Server-side PhonePe status verification + auto-issues `Invoice` |
| `POST` | `/api/orders/phonepe/callback` | PhonePe server-to-server webhook callback |
| `POST` | `/api/reservations` | Create a table reservation |

### Admin / Staff Endpoints (`/api/staff/*`, requires `ADMIN` or `STAFF` JWT cookie)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/staff/orders` | List orders with items, table, payments, `statusHistory`, & `invoice` |
| `PATCH` | `/api/staff/orders/:id/status` | Transition order status & append `OrderStatusHistory` |
| `PATCH` | `/api/staff/orders/:id/mark-paid` | Mark cash/at-counter order paid & issue permanent invoice |
| `POST` | `/api/staff/orders/:id/invoice` | Generate/fetch permanent tax invoice for an order |
| `POST` | `/api/staff/orders/:id/refund` | Refund a paid order & record `payment.refunded` event |
| `GET` / `PATCH` | `/api/staff/settings` | Read or update GST %, service charge %, GSTIN, legal address, & prefix |
| `GET` | `/api/staff/invoices` | List permanent generated invoices |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/staff/menu-items`, `/api/staff/menu-categories`, `/api/staff/showcase`, `/api/staff/tables` | Full CRUD & reordering |

---

## 5. PhonePe Payment Gateway Configuration

Set these environment variables in `backend/.env` (local) or **Render → Environment**:
- `PHONEPE_MERCHANT_ID`: Your PhonePe Business Merchant ID
- `PHONEPE_SALT_KEY`: Your PhonePe Salt Key
- `PHONEPE_SALT_INDEX`: Usually `1`
- `PHONEPE_ENV`: `SANDBOX` for UAT testing, `PRODUCTION` for live payments
- `WEB_ORIGIN`: Comma-separated allowed frontend origins (e.g., `https://rasoraa.com,https://admin.rasoraa.com`)

---

## 6. Running & Testing

```bash
# Backend tests (Vitest)
cd backend
npm test

# Backend production build
npm run build

# Frontend production build
cd ..
npm run build
```
