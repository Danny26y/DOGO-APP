# DOGO Web App — Implementation Summary & Architecture Guide

This document describes what was built to complete the DOGO Web MVP frontend, how every screen connects to the FastAPI backend, and how the application works end to end.

---

## 1. What Was Built

### 1.1 Backend CORS & Dev Proxy Alignment
- **[app/main.py](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/app/main.py#L32)**: Updated `CORSMiddleware` to allow `PUT` (required by `/api/v1/cart/items` and `/api/v1/merchant/store-profile`) and the `X-File-Name` request header (used by `/api/v1/customers/me/identity-submissions`).
- **[frontend/vite.config.ts](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/vite.config.ts)**: Added a Vite dev server proxy forwarding `/api` and `/health` requests to `http://127.0.0.1:8000` so the frontend and backend work seamlessly together during local development.

### 1.2 Theme & Visual System
- Preserved the mock UI visual identity in **[frontend/src/App.css](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/App.css)**:
  - Deep navy radial-gradient backdrop (`#07142f` to `#091936`)
  - Translucent gradient panels (`#101f42` / `#14284e`, `1px solid rgba(172, 191, 223, 0.16)`)
  - Primary blue actions (`#3979ed` / `#3f7cf4`), light-blue highlights (`#69a1ff`), and cyan (`#17c9c5`) accents
  - Pill-shaped top navigation bar with responsive mobile drawer (`<= 960px`)
  - Semantic status pills (`success`, `info`, `warning`, `danger`), inline banners, sub-tabs, and modal dialogs
- Cleaned up conflicting Vite starter rules in **[frontend/src/index.css](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/index.css)** and updated the page title in **[frontend/index.html](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/index.html)**.

### 1.3 Typed API Layer & Session Management
- **[frontend/src/types/api.ts](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/types/api.ts)**: TypeScript interfaces matching all FastAPI Pydantic request/response schemas and shared error envelopes.
- **[frontend/src/api/client.ts](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/api/client.ts)**:
  - Injects `Authorization: Bearer <access_token>` on authenticated calls.
  - Automatically performs single-flight refresh rotation (`POST /api/v1/auth/refresh`) on `401` responses and clears stored tokens if refresh fails.
  - Parses FastAPI's structured error envelope (`{"error":{"code","message","details","request_id"}}`) into `ApiError`.
  - Supports JSON requests, raw binary uploads, CSV uploads, and authenticated `Blob` downloads (`apiDownloadBlob`).
- **[frontend/src/api/endpoints.ts](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/api/endpoints.ts)**: Grouped endpoint functions (`healthApi`, `authApi`, `organizationsApi`, `customersApi`, `pricingApi`, `shipmentsApi`, `routingApi`, `marketplaceApi`, `ordersApi`, `paymentsApi`, `merchantApi`, `deliveryApi`, `adminApi`).
- **[frontend/src/context/AuthContext.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/context/AuthContext.tsx)** and **[frontend/src/context/authContextValue.ts](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/context/authContextValue.ts)**: React context storing current user (`GET /api/v1/users/me`), organization memberships (`GET /api/v1/organizations`), active organization selection (`localStorage`), and sign-in/logout handlers.
- **[frontend/src/utils/format.ts](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/utils/format.ts)**: Currency minor-unit formatting, date/time formatting, status pill tone mapping, and `Idempotency-Key` generation.

### 1.4 Screens & Modals Implemented
- **[frontend/src/App.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/App.tsx)**: Top-level shell, navigation across 8 screens, Paystack return URL awareness, and modal triggers.
- **[frontend/src/components/AuthModal.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/AuthModal.tsx)**: Sign in, registration (12+ character password), and 6-digit Email OTP request/verification.
- **[frontend/src/components/BookingModal.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/BookingModal.tsx)**: Two-step fare quote (`POST /api/v1/pricing/quotes`) and organization-backed shipment booking (`POST /api/v1/shipments`).
- **[frontend/src/components/HomeScreen.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/HomeScreen.tsx)**: Hero banner, 4-card action launcher, quick public parcel tracking lookup, and live recent shipments/orders for authenticated users.
- **[frontend/src/components/ShipmentsScreen.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/ShipmentsScreen.tsx)**: Organization shipment list & event timeline detail, public tracking & waybill QR verification, bulk CSV shipment upload, and OSRM route distance/duration estimator.
- **[frontend/src/components/MarketplaceScreen.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/MarketplaceScreen.tsx)**: Catalog browsing/search/filtering, public merchant storefront lookup, cart CRUD, idempotent checkout against saved addresses, Paystack hosted checkout launch, customer dashboard counts, and unpaid order cancellation.
- **[frontend/src/components/VerificationScreen.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/VerificationScreen.tsx)**: Profile editing, Email OTP verification, saved delivery address book CRUD, versioned terms/privacy acceptance, raw identity document upload, and organization/member management.
- **[frontend/src/components/MerchantScreen.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/MerchantScreen.tsx)**: Merchant dashboard, storefront profile editor, draft product creation/editing, atomic inventory adjustments, and paid order fulfillment transitions.
- **[frontend/src/components/DeliveryScreen.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/DeliveryScreen.tsx)**: Rider/driver application, online/offline availability control, assignment accept/decline, and role-scoped shipment progress events with proof of delivery.
- **[frontend/src/components/AdminScreen.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/AdminScreen.tsx)**: Platform & operations dashboards, pricing rule creation, product publish queue, identity submission download & review, delivery agent activation/suspension, manual shipment assignment/status updates, and audit logs.
- **[frontend/src/components/HelpScreen.tsx](file:///c:/Users/DELL%20LATITUDE%20E7240/Desktop/GITHUB%20REPOS/DOGO-APP/frontend/src/components/HelpScreen.tsx)**: Policy-aligned FAQs and live `/health/live` + `/health/ready` diagnostics.

---

## 2. How the App Works

```mermaid
flowchart LR
  User["Browser UI (React + Vite :5173)"] -->|"/api/v1/* & /health/*"| Proxy["Vite Dev Proxy / CORS"]
  Proxy --> API["FastAPI Backend (:8000)"]
  API --> DB["SQLite / PostgreSQL (Alembic)"]
  API --> Paystack["Paystack Adapter"]
  API --> SMTP["Email OTP Adapter"]
  API --> OSRM["OSRM Routing Adapter"]
  API --> Files["Private Verification Volume"]
```

### 2.1 Authentication & Organizations
1. **Register / Sign in**: Users register via `POST /api/v1/auth/register` (minimum 12-character password) or sign in via `POST /api/v1/auth/login`. Both return a short-lived JWT `access_token` and an opaque `refresh_token`.
2. **Email OTP (optional)**: When `EMAIL_OTP_ENABLED=true` on the server, unverified users receive a `403` on login and can request/verify a 6-digit OTP via `/api/v1/auth/email-otp/request` and `/api/v1/auth/email-otp/verify`.
3. **Token Rotation**: When an API call receives `401`, `apiRequest` calls `POST /api/v1/auth/refresh` once, stores the rotated tokens, and retries the failed request.
4. **Organizations**: Users belong to one or more organizations (`business`, `enterprise`, or `individual`) with roles (`owner`, `admin`, `member`, `merchant_staff`, `enterprise_user`). Organization creators become `owner` and can add/update/remove members.

### 2.2 Shipments, Pricing Quotes, Tracking & Routing
1. **No Hardcoded Fares**: Quotes are always fetched from `POST /api/v1/pricing/quotes` using configured admin pricing rules (`origin_zone`, `destination_zone`, `delivery_tier`, `package_weight_kg`). If no rule exists for that route, the API returns `503`. Quotes expire after 15 minutes and can be used once.
2. **Booking & Bulk CSV**: Authenticated organization members redeem a quote via `POST /api/v1/shipments`, or upload up to 500 quote-backed rows via `POST /api/v1/shipments/bulk` (`text/csv`, max 2 MB). Each shipment gets a `tracking_number`, `waybill_number`, and `qr_verification_code`.
3. **Public Lookups**: Anyone can check status timelines at `GET /api/v1/tracking/{tracking_number}` or validate waybill tokens at `GET /api/v1/waybills/verify/{verification_code}` without signing in.
4. **Road Routing**: Authenticated users can query road distance and drive time at `GET /api/v1/routing/route` when `OSRM_BASE_URL` is configured.

### 2.3 Marketplace, Checkout, Payments & Merchant Fulfillment
1. **Catalog & Storefronts**: Public routes `GET /api/v1/marketplace/categories`, `GET /api/v1/marketplace/products`, and `GET /api/v1/marketplace/stores/{storefront_slug}` only expose published, in-stock products.
2. **Cart & Order Creation**: Customers manage cart quantities via `/api/v1/cart*`, then submit `POST /api/v1/orders` with a client-generated `Idempotency-Key` and a caller-owned `delivery_address_id` from `/api/v1/customers/me/addresses`. Orders start unpaid (`status: awaiting_payment`, `payment_status: pending`).
3. **Cancellation**: Unpaid `awaiting_payment` orders can be cancelled with a required reason via `POST /api/v1/orders/{id}/cancel` with no fee.
4. **Paystack Checkout & Webhooks**: `POST /api/v1/payments/initialize` returns a Paystack hosted `checkout_url`. Redirecting back to the frontend does **not** mark an order paid; only a verified `POST /api/v1/webhooks/paystack` event marks the order `paid`, reserves inventory (or sets `paid_needs_review` if stock became insufficient), and creates merchant fulfillment records.
5. **Merchant Fulfillment**: Merchant `owner`/`admin`/`merchant_staff` users advance their organization's portion via `PATCH /api/v1/merchant/orders/{order_id}/fulfillment` in strict order: `accepted` -> `preparing` -> `ready_for_pickup` -> `handed_to_rider` (which consumes reserved stock and records an inventory movement).

### 2.4 Rider & Driver Delivery Operations
1. Users with a saved `full_name` and `phone` apply via `POST /api/v1/delivery/agents/apply` (`rider` or `driver`).
2. A platform admin activates the agent (`PATCH /api/v1/admin/delivery/agents/{id}`).
3. Active agents toggle availability (`online`/`offline`) via `PATCH /api/v1/delivery/me/availability`, accept or decline assigned shipments (`PATCH /api/v1/delivery/me/assignments/{id}`), and record shipment progress (`POST /api/v1/delivery/me/assignments/{id}/events`).
4. Role permissions are enforced server-side: `driver` records `pickup_scheduled`, `picked_up`, `in_transit`, `exception`; `rider` records `out_for_delivery`, `delivered`, `exception`. Recording `delivered` requires an explicit `proof_method` (`otp`, `photo`, or `signature`) and `proof_reference`.

### 2.5 Customer Identity Review & Platform Admin
- **Verification Terms**: `/api/v1/customers/me/verification-terms*` reports `configured: false` / `503` until legal terms/privacy URLs and versions are configured in environment settings.
- **Identity Submissions**: Customers upload raw PDF, JPEG, or PNG bytes (<= 5 MiB) to `POST /api/v1/customers/me/identity-submissions`.
- **Platform Admin Console**: Accessible only to emails listed in `PLATFORM_ADMIN_EMAILS`. Provides summary & operations dashboards, pricing rule creation, draft product publishing, identity document download & approval/rejection, delivery agent management, manual shipment assignment/status transitions, and read-only audit logs.

---

## 3. Running & Verifying Locally

1. **Apply database migrations**:
   ```powershell
   .\.venv\Scripts\alembic.exe upgrade head
   ```
2. **Start backend API**:
   ```powershell
   .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
   ```
3. **Start frontend dev server**:
   ```powershell
   npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173
   ```
4. **Open in browser**: `http://127.0.0.1:5173/` (OpenAPI docs at `http://127.0.0.1:8000/docs`).

### Verification Checks Run
- `npm --prefix frontend run build` (`tsc -b && vite build`): succeeded.
- `npm --prefix frontend run lint` (`oxlint`): 0 warnings, 0 errors across 20 files.
- `.\.venv\Scripts\pytest.exe -q`: 20 backend tests passed.
