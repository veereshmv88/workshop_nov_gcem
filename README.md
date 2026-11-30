# Schedula — Production-Style Appointment Scheduling SaaS

> A complete, production-grade appointment scheduling platform inspired by Calendly. Built with **Next.js (App Router)**, a **modular monolith service-driven architecture**, and integrated with **Aiven PostgreSQL**, **Aiven Valkey**, and **Aiven Kafka**.

---

## 1. Architecture Overview & Principles

Schedula follows a **modular monolith** design where each domain is encapsulated inside an independent business service with its own repository, business logic, validation, and typed interfaces.

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         SCHEDULA WEB APPLICATION                         │
│                           (Next.js App Router)                           │
│                                                                          │
│  ┌────────────────────┐   ┌────────────────────┐   ┌──────────────────┐  │
│  │   Public Booking   │   │   Host Dashboard   │   │  Authentication  │  │
│  │   /book/[username] │   │     /dashboard     │   │   /login, /reg   │  │
│  └─────────┬──────────┘   └─────────┬──────────┘   └────────┬─────────┘  │
│            │                        │                       │            │
│            ▼                        ▼                       ▼            │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │                     MODULAR BUSINESS SERVICES                      │  │
│  │                                                                    │  │
│  │  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌───────────┐  │  │
│  │  │ User Service │ │ Appointment  │ │ Availability │ │  Booking  │  │  │
│  │  │              │ │ Service      │ │ Service      │ │  Service  │  │  │
│  │  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └─────┬─────┘  │  │
│  └─────────┼────────────────┼────────────────┼───────────────┼────────┘  │
│            │                │                │               │           │
└────────────┼────────────────┼────────────────┼───────────────┼───────────┘
             │                │                │               │
             ▼                ▼                ▼               ▼
┌───────────────────────────┐   ┌──────────────────────────┐   │
│       AIVEN VALKEY        │   │     AIVEN POSTGRESQL     │   │
│  (Redis-Compatible Node)  │   │  (Prisma ORM - Source)   │   │
│                           │   │                          │   │
│ • Calculated Slots Cache  │   │ • users & user_profiles  │   │
│ • Atomic Slot Locks       │   │ • appointment_types      │   │
│ • Rate Limiting           │   │ • availability_rules     │   │
│ • Idempotency Keys (24h)  │   │ • bookings & history     │   │
│ • Host Profile Caching    │   │ • transactional outbox   │   │
└───────────────────────────┘   └────────────┬─────────────┘   │
                                             │                 │
                                    Outbox Pattern (ACID)      │
                                             │                 │
                                             ▼                 ▼
                                ┌──────────────────────────┐   │
                                │   outbox_events Table    │   │
                                └────────────┬─────────────┘   │
                                             │                 │
                                             │                 │
┌────────────────────────────────────────────┼─────────────────┼───────────┐
│              INDEPENDENT BACKGROUND WORKERS IN REPOSITORY                │
│                                            │                             │
│       ┌────────────────────────────────────▼┐                            │
│       │        workers/outbox-publisher.ts  │                            │
│       │ (Reads PENDING events & publishes)  │                            │
│       └──────────────────┬──────────────────┘                            │
│                          │                                               │
│                          ▼                                               │
│             ┌─────────────────────────┐                                  │
│             │       AIVEN KAFKA       │                                  │
│             │  • appointment-created  │                                  │
│             │  • appointment-cancelled│                                  │
│             └────────────┬────────────┘                                  │
│                          │                                               │
│                          ▼                                               │
│       ┌─────────────────────────────────────┐                            │
│       │    workers/notification-worker.ts   │                            │
│       │   (Group: notification-service)     │                            │
│       │ • Validates schema contracts        │                            │
│       │ • Idempotent notification logging   │                            │
│       │ • SMTP / Structured Dispatch        │                            │
│       └──────────────────┬──────────────────┘                            │
│                          │                                               │
│                          ▼                                               │
│             ┌─────────────────────────┐                                  │
│             │ notification_logs Table │                                  │
│             │      (PostgreSQL)       │                                  │
│             └─────────────────────────┘                                  │
└──────────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Tenets
1. **Single Application**: No microservices or container sprawl. All backend services, Route Handlers, and workers reside in one clean, maintainable repository.
2. **PostgreSQL as Primary Source of Truth**: Guaranteed zero double bookings via atomic `prisma.$transaction` and relational constraints.
3. **Transactional Outbox Pattern**: When an appointment is created or cancelled, the booking record and outbox event are committed inside the exact same database transaction, guaranteeing event publication without 2PC.
4. **Valkey High-Speed Coordination**: Atomic slot reservation locks (`SET NX PX`), 5-minute availability caching, and 24-hour API idempotency keys.
5. **Kafka Asynchronous Delivery**: Decoupled notification processing with consumer group `notification-service` and versioned event contracts.

---

## 2. Technology Stack

- **Framework**: Next.js 16 (App Router, Turbopack, React 19, TypeScript)
- **Styling**: Tailwind CSS
- **Database & ORM**: Aiven PostgreSQL with Prisma ORM
- **Cache & Fast Locks**: Aiven Valkey (Redis-compatible client with `ioredis`)
- **Event Streaming**: Aiven Kafka with `kafkajs`
- **Validation**: Zod (100% strict schemas for requests and event contracts)
- **Security**: `bcryptjs` password hashing, HTTP-only session cookies with JWT

---

## 3. Database Schema (Normalized 10 Relational Tables)

| Table | Description |
|---|---|
| `users` | Host accounts with authentication credentials and roles |
| `user_profiles` | Public booking profile, unique username, bio, and timezone |
| `appointment_types` | Meeting configurations (title, slug, duration, location URL, color) |
| `availability_rules` | Host working hours per weekday (0-6), buffer times, notice limits |
| `availability_breaks` | Inter-day break intervals (e.g. Lunch 12:30 - 13:30) |
| `unavailable_dates` | Explicit blocked holiday and vacation dates |
| `bookings` | Customer appointments with timestamps, guest info, and status |
| `booking_history` | Audit trail for booking lifecycle actions (CREATED, CANCELLED, etc.) |
| `outbox_events` | Transactional outbox records for Kafka event publishing |
| `notification_logs` | Audit record of email notifications dispatched to guests |

---

## 4. Setup and Installation

### Prerequisites
- Node.js v20+ or v24+
- npm v10+

### Step 1: Clone & Install Dependencies
```bash
cd schedula
npm install
```

### Step 2: Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Fill in your configuration:
```ini
# PostgreSQL (Aiven PostgreSQL or Neon PostgreSQL)
DATABASE_URL="postgresql://<user>:<password>@<host>:<port>/<database>?sslmode=require"

# Aiven Valkey (Redis-compatible URI)
VALKEY_URL="rediss://default:<password>@<host>:<port>"

# Aiven Kafka
KAFKA_BROKERS="<host>:<port>"
KAFKA_USERNAME="<username>"
KAFKA_PASSWORD="<password>"
KAFKA_CLIENT_ID="schedula"
KAFKA_SSL="true"

# Security
SESSION_SECRET="your-32-character-secret-key-goes-here"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# SMTP (Optional: Falls back to structured development logger)
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASSWORD=""
SMTP_FROM="Schedula Notifications <notifications@schedula.app>"
```

### Step 3: Run Database Migrations & Seed Demo Data
```bash
# Push schema to PostgreSQL
npx prisma db push

# Seed realistic demo host (demo@schedula.app / password123)
npm run db:seed
```

### Step 4: Start Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 5. Independent Background Workers

Schedula includes two independently executable worker processes:

### 1. Transactional Outbox Publisher
Reads unpublished events from `outbox_events` and publishes them to Aiven Kafka:
```bash
# Single pass
npm run worker:outbox

# Continuous background daemon
npx tsx workers/outbox-publisher.ts --daemon
```

### 2. Notification Worker
Consumes Kafka events (`appointment-created`, `appointment-cancelled`) under consumer group `notification-service`:
```bash
# Single pass
npm run worker:notification

# Continuous background daemon
npx tsx workers/notification-worker.ts --daemon
```

---

## 6. Verification and E2E Testing

Schedula comes with a comprehensive automated test suite verifying all 8 critical operational phases:

```bash
npm run test:e2e
```

### What the Test Suite Verifies:
1. **User Registration & Auth**: Password hashing with bcrypt, unique usernames, session cookies.
2. **Appointment Management**: Creation, slug collision handling, duration checks.
3. **Availability Engine**: Slot calculation considering working hours, lunch breaks, buffers, and notice periods.
4. **Aiven Valkey Coordination**: Slot caching, atomic locks (`SET NX PX`), and request idempotency.
5. **Transactional Booking & Outbox**: Simultaneous write of booking + outbox event in one PostgreSQL transaction.
6. **Double Booking Prevention**: Guaranteed 409 Conflict if attempting to book an overlapping slot.
7. **Kafka & Notification Delivery**: Outbox publishing, Kafka consumption, and email notification logging.
8. **Cancellation Lifecycle**: Status transition, reason audit logging, and cancellation event dispatch.

---

## 7. REST API Documentation

### Authentication
- `POST /api/auth/register` — Create host account & profile
- `POST /api/auth/login` — Sign in and receive HTTP-only session cookie
- `POST /api/auth/logout` — Clear session
- `GET /api/auth/me` — Get current host profile

### Appointment Types
- `GET /api/appointments` — List host appointment types
- `POST /api/appointments` — Create new appointment type
- `GET /api/appointments/:id` — Get single appointment type
- `PUT /api/appointments/:id` — Update appointment type
- `DELETE /api/appointments/:id` — Delete appointment type

### Availability & Slots
- `GET /api/availability` — Get weekly working hours and breaks
- `PUT /api/availability` — Update weekly schedule
- `GET /api/availability/slots?hostId=...&appointmentTypeId=...&date=YYYY-MM-DD` — Public calculated slots
- `GET /api/availability/unavailable-dates` — List blocked holiday dates
- `POST /api/availability/unavailable-dates` — Block specific date
- `DELETE /api/availability/unavailable-dates?id=...` — Unblock date

### Bookings
- `GET /api/bookings?status=...` — List host bookings with optional filter
- `POST /api/bookings` — Public guest booking submission (Supports `idempotency-key` header & rate-limiting)
- `GET /api/bookings/:id` — Get booking details
- `PUT /api/bookings/:id/status` — Confirm, complete, or cancel booking (Triggers outbox event)
- `GET /api/dashboard/metrics` — Aggregate counters for host dashboard overview

---

## 8. Workshop Demonstration Guide

### Demo Account
- **Email**: `demo@schedula.app`
- **Password**: `password123`
- **Public Booking Link**: `http://localhost:3000/book/demo`

### Scripted 5-Minute Walkthrough:
1. **Landing Page**: Open `http://localhost:3000` to review the architecture badges and live links.
2. **Guest Booking Experience**:
   - Navigate to `http://localhost:3000/book/demo`.
   - Select "Technical Consultation & Advisory (30 mins)".
   - Pick tomorrow's date: notice dynamic slots generated in real time.
   - Select a slot, enter guest name and email, and click **Confirm Appointment**.
   - Inspect the Confirmation Page showing meeting link and calendar summary.
3. **Valkey & Outbox Inspection**:
   - Check the `outbox_events` table in PostgreSQL: observe the `appointment.created` event created in the same atomic transaction.
4. **Worker Dispatch**:
   - Run `npm run worker:outbox` to publish events to Aiven Kafka.
   - Run `npm run worker:notification` to consume from Kafka and log notification dispatch.
5. **Host Dashboard**:
   - Log into `http://localhost:3000/login` with `demo@schedula.app` / `password123`.
   - Check **Overview**: real-time counters and recent booking activity.
   - Check **Bookings**: inspect details and test cancellation.
   - Check **Availability**: configure lunch break and observe slot recalculation.
