# StagePass — Full-Stack Event Ticket Booking System

A full-stack, concurrency-safe Event Ticket Booking System built with **Node.js, TypeScript, Express, PostgreSQL, Prisma, React, and Tailwind CSS** using strict **Test-Driven Development (Red-Green-Refactor)** and SOLID layered architecture.

---

## Core Architecture & Engineering Highlights

### 1. Modular Layered Backend (`backend/src/`)
* **Routing & Validation (`*.routes.ts`, `*.schema.ts`)**: Express routers protected by JWT authentication (`authenticate`) and Role-Based Access Control (`requireAdmin`), with strict runtime payload and query validation powered by **Zod**.
* **Controllers (`*.controller.ts`)**: Thin HTTP adapters handling request parsing and status codes without leaking business logic.
* **Services & Repositories (`*.service.ts`, `*.repository.ts`)**: Encapsulate domain rules, transactional locking, and Prisma queries.
* **PostgreSQL Persistence (`prisma/schema.prisma`)**: Relational schema with foreign-key integrity, composite unique constraints, indexed date/category lookups, and `Decimal(10, 2)` precision for currency.

### 2. Concurrency & Business Rule Guarantees
* **Race-Condition-Safe Seat Deduction**: `POST /api/events/:id/book` executes inside a PostgreSQL transaction using `SELECT ... FOR UPDATE` row-level locking on the target `Event` row. Parallel requests competing for the last available seats serialize cleanly without dropping `seatsAvailable` below `0`.
* **Price & Discount Snapshotting**: Every `Booking` persists the exact `totalPrice`, `couponCode`, and `discountAmount` at checkout so subsequent admin price edits never mutate historical receipts.
* **Idempotent Cancellation & Seat Restoration**: `POST /api/bookings/:id/cancel` verifies booking ownership (`403` for non-owners), blocks cancelling started events (`400`), guards against duplicate cancellations (`400`), and atomically restores tickets to `seatsAvailable`.
* **Unique Event Code Enforcement**: Duplicate `eventCode` values are rejected with `409 Conflict` on both event creation (`POST`) and updates (`PUT`).
* **Multi-Modal Authentication**: Supports Email/Password registration & login (`bcryptjs` + JWT), passwordless Email/Mobile OTP login (SHA-256 hashed 6-digit codes with 10-minute TTL and 5-attempt brute-force lockout), Forgot/Reset Password via OTP, and Google OAuth 2.0 ID token verification.

### 3. Modern Frontend Experience (`frontend/src/`)
* **Frosted Glass Auth Flow**: Clean two-tab **Sign In / Sign Up** switcher with isolated form states, contextual login methods (Password, Email OTP, Mobile OTP, Google Sign-In), password generator, and live password strength checklist.
* **Event Discovery & Spotlight**: Featured event carousel, dynamic category filtering (including custom admin-created categories), multi-parameter search (`name`, `venue`, `price`, `date`), scheduled `bookingOpensAt` countdown states, and **Notify Me** waitlist toggles.
* **Split-Screen Checkout & Digital Passes**: Two-column checkout with real-time promo coupon validation (`PERCENTAGE` or `FLAT`), multiple payment modes, animated payment confirmation, **scannable QR Entry Pass modal**, and **client-side binary `.pdf` ticket download**.
* **Admin Operations Console**: Executive KPI cards, category revenue breakdown, per-event analytics modal (tickets sold, empty seats, fill rate, attendee ledger), **per-event Excel/CSV report export**, promo coupon manager, and **Venue Gate Pass Verifier**.

---

## Local Setup & Running Instructions

### Prerequisites
* **Node.js** v20+
* **Docker & Docker Compose** (or local PostgreSQL 15+)

### 1. Start PostgreSQL Databases
From the repository root (`event-ticket-booking/`):
```bash
docker compose up -d
```
This launches two isolated PostgreSQL instances:
* **Development DB**: `localhost:5434` (`event_booking_dev`)
* **Automated Test DB**: `localhost:5433` (`event_booking_test`)

### 2. Configure & Start the Backend API
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```
The API server starts at `http://localhost:5000` (`GET /api/health`).

#### Seeded Demo Accounts
* **Admin Account**: `admin@eventdesk.io` / `Admin@1234`
* **User Account**: `user@eventdesk.io` / `User@1234`

### 3. Configure & Start the Frontend SPA
In a separate terminal from the repository root:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Automated Test Suite & Coverage Report

Tests run against the dedicated PostgreSQL test container (`localhost:5433`) using **Vitest** and **Supertest**:

```bash
cd backend
npm run test:coverage
```

### Latest Test Execution Summary
```text
Test Files  4 passed (4)
     Tests  30 passed (30)

✓ src/__tests__/auth.test.ts (11 tests)
  - User registration, duplicate email conflict (409), password/email validation (400)
  - Credential login, wrong password/unknown user rejection (401)
  - Passwordless OTP request/verify, single-use replay protection, 5-attempt lockout (429)
  - Forgot/reset password lifecycle and JWT Bearer route protection
✓ src/__tests__/events.test.ts (9 tests)
  - Admin RBAC enforcement (403 for standard users)
  - Unique eventCode validation on create and update (409)
  - Upcoming-only chronological listing and multi-criteria search filtering
  - Seat capacity increments and event deletion
✓ src/__tests__/bookings.test.ts (7 tests)
  - Atomic ticket booking, seat deduction, and price snapshotting
  - Fractional/zero/negative ticket rejection and capacity overflow rejection
  - Past-event booking rejection
  - Parallel race-condition concurrency test (4 concurrent requests competing for 5 seats)
  - Owner-only cancellation, seat restoration, double-cancel prevention, and started-event guard
✓ src/__tests__/edge-cases.test.ts (3 tests)
  - Promo coupon validation, maxUses enforcement, admin analytics & per-event CSV export
  - Scheduled bookingOpensAt window enforcement and Notify Me waitlist toggle
  - Blocking deletion of events with existing bookings (409)
```

---

## Application Screenshots

### 1. Authentication & Live Showcase
![Authentication Screen](docs/screenshots/01-auth.png)

### 2. Event Discovery & Spotlight Carousel
![Events Explore Dashboard](docs/screenshots/02-events.png)

### 3. Split-Screen Checkout & Promo Coupons
![Checkout and Payment](docs/screenshots/03-checkout.png)

### 4. My Tickets & Scannable QR Entry Pass
![My Tickets and QR Pass](docs/screenshots/04-MyTickets.png)

### 5. Per-Event Analytics & Attendee Ledger
![Event Analytics](docs/screenshots/05-analytics.png)

### 6. Admin Operations Console
![Admin Console](docs/screenshots/06-admin.png)

### 7. Promo Coupon Management
![Coupon Management](docs/screenshots/07-Coupon.png)

### 8. Payment Confirmation
![Payment Success](docs/screenshots/08-payment-success.png)

---

## My AI Usage

### AI Tools Used
* **Google Gemini**: Used throughout the development lifecycle as a pair-programming collaborator for architecture planning, TDD test-case generation, database transaction design, frontend component implementation, and debugging.

### How I Used AI
1. **Architecture & Schema Design**: Brainstormed the layered module boundaries (`routes` -> `controllers` -> `services` -> `repositories`) and designed the Prisma PostgreSQL schema supporting RBAC, hashed OTP tokens, promo coupons, and transactional bookings.
2. **Test-Driven Development (Red-Green-Refactor)**: Generated comprehensive integration and edge-case test suites (`auth.test.ts`, `events.test.ts`, `bookings.test.ts`, `edge-cases.test.ts`) first to verify failing (`RED`) states before implementing service logic (`GREEN`), including a parallel `Promise.all` concurrency test for row-level locking (`FOR UPDATE`).
3. **Debugging & Edge-Case Hardening**: Diagnosed and resolved real issues surfaced during manual and automated testing—such as port collisions with local PostgreSQL services, SMTP fallback handling when credentials are unconfigured, passwordless-to-password account completion, and absolute text matrix positioning in the client-side binary PDF pass generator.
4. **UI/UX Iteration**: Iterated on the React + Tailwind interface to deliver a clean, responsive user experience featuring split-screen checkout, promo code validation, scannable QR entry passes, and an Admin Operations Console with per-event Excel/CSV reporting.

### Reflection on AI Impact
Using AI structured around strict TDD guardrails accelerated boilerplate setup and helped surface subtle edge cases early—such as race conditions under simultaneous bookings, double-cancellation seat inflation, and coupon redemption limits. Reviewing every generated module against failing tests and manual end-to-end verification ensured the codebase remained clean, modular, and completely understood at every layer.
