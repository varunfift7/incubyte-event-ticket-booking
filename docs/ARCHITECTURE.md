# Architecture — Event Ticket Booking System

A high-level view of how the React frontend, FastAPI backend, PostgreSQL database, and
JWT authentication fit together. Authentication, events, bookings, cancellation, seat
management, search refinements, and the React SPA are all implemented.

---

## 1. System at a glance

```mermaid
flowchart LR
    subgraph Browser
        UI[React SPA<br/>Vite + Tailwind + Router]
        API_CLIENT[Axios API client<br/>Bearer token]
        UI <--> API_CLIENT
    end

    subgraph Server
        FASTAPI[FastAPI app]
        ROUTERS[Routers<br/>HTTP + validation]
        SERVICES[Services<br/>business rules]
        AUTH[Security<br/>hashing + JWT]
        ORM[SQLAlchemy models]
        ROUTERS --> SERVICES
        SERVICES --> ORM
        SERVICES --> AUTH
        FASTAPI --> ROUTERS
    end

    subgraph Data
        PG[(PostgreSQL 16+)]
    end

    API_CLIENT -- "HTTPS / JSON" --> FASTAPI
    ORM -- "SQL / transactions" --> PG
```

**Principles**

- The React app is a pure client; it holds no business authority.
- FastAPI owns validation, authorization, and business rules.
- PostgreSQL is the source of truth and enforces critical invariants independently.
- Every privileged decision is re-checked on the server, regardless of what the UI shows.

---

## 2. Request lifecycle

```mermaid
sequenceDiagram
    participant B as Browser (React)
    participant R as Router
    participant S as Service
    participant D as PostgreSQL

    B->>R: HTTP request + JSON + Bearer token
    R->>R: Validate payload (Pydantic)
    R->>R: Authenticate token, load user + role
    R->>S: Call service with validated data + current user
    S->>S: Apply business rules
    S->>D: Transactional SQL
    D-->>S: Rows / constraint result
    S-->>R: Domain result or domain error
    R-->>B: JSON response + status code
```

Router responsibilities stay thin: parse, authorize at the route boundary, delegate, map
domain errors to HTTP status codes. Business decisions live in services so they can be
tested without HTTP.

**Application construction.** `create_app(settings)` is a factory rather than an
import-time global. It accepts injected settings, builds a lazy SQLAlchemy engine, registers
routers, and disposes the engine through the application lifespan. Tests build isolated
applications without relying on process-wide state.

### 2.1 Health checks

| Endpoint | Purpose | Database access |
| --- | --- | --- |
| `GET /health` | Liveness: the process is serving requests | None |
| `GET /health/db` | Readiness: PostgreSQL answers `SELECT 1` | One short-lived connection |

A failed database check returns 503 with a generic message, so connection strings and
credentials never reach the client. Liveness stays green when PostgreSQL is down, which
keeps process health and dependency health separate.

---

## 3. Authentication and authorization

### 3.1 Registration and login

```mermaid
sequenceDiagram
    participant U as User
    participant F as React app
    participant A as Auth API
    participant DB as PostgreSQL

    U->>F: Submit registration form
    F->>A: POST /api/auth/register
    A->>A: Validate payload, normalize email
    A->>DB: Check email uniqueness
    A->>A: Hash password (Argon2id, per-password salt)
    A->>DB: Insert user (role = USER)
    A-->>F: 201 user (no password fields)

    U->>F: Submit login form
    F->>A: POST /api/auth/login
    A->>DB: Load user by email
    A->>A: Verify password hash
    A->>A: Sign short-lived JWT
    A-->>F: 200 access token
    F->>F: Store token, update auth context
```

### 3.2 Authenticated requests

```mermaid
sequenceDiagram
    participant F as React app
    participant A as FastAPI
    participant DB as PostgreSQL

    F->>A: Request with Authorization: Bearer <token>
    A->>A: Verify signature and expiry
    A->>DB: Load user by token subject
    alt user missing or token invalid
        A-->>F: 401 Unauthorized
    else valid user
        A->>A: Check role / ownership for the action
        alt not permitted
            A-->>F: 403 Forbidden
        else permitted
            A-->>F: Normal response
        end
    end
```

**Decisions**

- Access tokens only, ~30 minutes, HS256 with a secret from environment. No refresh tokens
  in scope; a 401 sends the user back to login.
- The token carries the user identifier. Role and account state are loaded from the
  database on each request, so changes take effect immediately and a stale token cannot
  preserve admin rights.
- Passwords are hashed with Argon2id through `pwdlib`, using a per-password salt. Hashes
  never appear in responses or logs.
- Login compares the password against the stored hash and returns the same generic
  `401 Invalid email or password` for an unknown email and a wrong password.
- Frontend route guards improve UX only. They are not a security boundary.

---

## 4. Booking and cancellation flows

### 4.1 Booking with concurrency safety

The critical section is seat decrement. Two users booking the last seat at the same time
must not both succeed.

```mermaid
sequenceDiagram
    participant U as Customer
    participant A as Booking service
    participant DB as PostgreSQL

    U->>A: POST /api/events/:id/book {tickets}
    A->>A: Validate tickets as a positive whole number
    A->>DB: BEGIN
    A->>DB: SELECT event FOR UPDATE
    DB-->>A: Event row (locked)
    alt event started or not found
        A->>DB: ROLLBACK
        A-->>U: 409 / 404
    else seats < requested
        A->>DB: ROLLBACK
        A-->>U: 409 sold out / insufficient seats
    else seats sufficient
        A->>DB: INSERT booking (price snapshot, total, status)
        A->>DB: UPDATE event SET available_seats = available_seats - n
        A->>DB: COMMIT
        A-->>U: 201 booking
    end
```

**Why row locking**

`SELECT ... FOR UPDATE` serializes competing bookings on the same event row. The losing
transaction waits, then re-reads the updated seat count and fails cleanly. A
`CHECK (available_seats >= 0)` constraint is a final safety net: even a logic bug cannot
persist negative inventory.

Rejected requests roll back before any write, satisfying the rule that invalid bookings
must not change seat counts.

### 4.2 Price snapshot

`unit_price` and `total_price` are copied from the event at booking time using exact
decimal arithmetic. Later edits to the event price do not rewrite historical bookings.

### 4.3 Cancellation

```mermaid
sequenceDiagram
    participant U as Customer
    participant A as Booking service
    participant DB as PostgreSQL

    U->>A: POST /api/bookings/:id/cancel
    A->>DB: BEGIN
    A->>DB: SELECT booking FOR UPDATE
    alt booking not found
        A-->>U: 404
    else caller is not owner
        A-->>U: 403
    else booking already cancelled
        A-->>U: 409
    else event already started
        A-->>U: 409
    else valid
        A->>DB: SELECT event FOR UPDATE
        A->>DB: UPDATE booking SET status=CANCELLED, cancelled_at=now
        A->>DB: UPDATE event SET available_seats = available_seats + n
        A->>DB: COMMIT
        A-->>U: 200 cancelled booking
    end
```

The status transition and seat restoration happen in one transaction. The second
cancellation attempt sees `CANCELLED` and fails without adding seats again.

**Ownership returns 403.** If the booking exists but belongs to another user, the service
returns 403 before any state change. The booking remains `CONFIRMED` and seats are
untouched (BR-17). The API deliberately does not hide the booking's existence with a 404,
because every caller is authenticated and 403 states the real reason. This rule is tested
explicitly, not just documented.

### 4.4 Event deletion

Deleting an event that has any booking — `CONFIRMED` or `CANCELLED` — returns **409** and
leaves the event, its bookings, and seat counts untouched (BR-16). This is a deliberate
interpretation of the assessment: hard deletion would orphan or erase booking history.

Two layers enforce it:

1. The event service checks for referencing bookings inside the delete transaction and
   raises a domain conflict before deletion.
2. The `bookings.event_id` foreign key uses `ON DELETE RESTRICT`, so a direct SQL delete
   fails even if the service check is bypassed by a future code path.

Only an event with zero booking rows can be deleted. The frontend shows the returned
message rather than offering a misleading "success".

### 4.5 Seat addition

`POST /api/events/:id/add-seats` is admin-only. The service locks the event row, verifies
that adding the requested seats cannot exceed PostgreSQL's signed 32-bit integer maximum,
then increments and commits. A missing event returns 404; a non-admin returns 403; an
overflow returns 409 with a clear message. The frontend exposes this as a per-event control
on the admin dashboard and refreshes the row from the response.

### 4.6 Reads and pagination

`GET /api/events/:id` returns one event or 404. `GET /api/events` supports `limit` (1–100)
and `offset`; `/api/events/search` supports the same pagination plus text, category, venue,
`date_from`, `date_to`, `min_price`, and `max_price`. Inclusive bounds keep the contract
predictable. Inverted date or price ranges return 422 rather than silently returning
nothing.

---

## 5. Data model

The `users`, `events`, and `bookings` tables and their Alembic migrations are implemented.

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : places
    EVENTS ||--o{ BOOKINGS : receives

    USERS {
        bigint id PK
        varchar email UK
        varchar password_hash
        varchar full_name
        enum role
        timestamptz created_at
    }

    EVENTS {
        bigint id PK
        varchar code UK
        varchar name
        varchar venue
        varchar category
        timestamptz starts_at
        numeric ticket_price
        int available_seats
        timestamptz created_at
        timestamptz updated_at
    }

    BOOKINGS {
        bigint id PK
        bigint user_id FK
        bigint event_id FK
        int ticket_count
        numeric unit_price
        numeric total_price
        enum status
        timestamptz booked_at
        timestamptz cancelled_at
    }
```

**Schema management**

Alembic owns the schema. `0001_create_users` creates the `user_role` enum and the `users`
table; `0002_create_events` creates the `events` table, its check constraints, and its
listing/search indexes; `0003_create_bookings` creates the `booking_status` enum and the
`bookings` table with price snapshots and booking-history foreign keys. There is no
`create_all` call in application code. Tests apply the migration chain to the dedicated test
database, so the migration itself is exercised rather than bypassed.

**Integrity rules enforced by the database**

- Unique index on normalized event code and user email.
- `events.ticket_price >= 0`, `events.available_seats >= 0`,
  `bookings.ticket_count >= 1`, and non-negative booking prices.
- The booking status and `cancelled_at` timestamp must agree: a confirmed booking has no
  cancellation time; a cancelled booking has one.
- Foreign keys from bookings to users and events; `bookings.event_id` is
  `ON DELETE RESTRICT` so booking history cannot be silently deleted with an event.
- Indexes on `events.starts_at`, `events.category`, and booking foreign keys to keep
  listing and filtering predictable.
- Upcoming listing and search compare against one server-side UTC "now" and exclude past
  events. Search applies text, category, venue, inclusive date bounds, inclusive price
  bounds, and `limit`/`offset` pagination.

---

## 6. Frontend architecture

```mermaid
flowchart TD
    MAIN[main.jsx] --> APP[App + Router]
    APP --> PUBLIC[Public routes<br/>/login, /register]
    APP --> GUARD[Protected route guard]
    GUARD --> CUSTOMER[Customer routes<br/>/events, /bookings]
    GUARD --> ADMIN[Admin route guard]
    ADMIN --> ADMINPAGES[Admin routes<br/>/admin]
    PUBLIC --> AUTHCTX[Auth context]
    CUSTOMER --> AUTHCTX
    ADMINPAGES --> AUTHCTX
    AUTHCTX --> CLIENT[Axios client]
    CUSTOMER --> CLIENT
    ADMINPAGES --> CLIENT
    CLIENT --> BACKEND[FastAPI]
```

- **Auth context** holds the token, current user, and login/register/logout actions. It
  restores a stored session through `GET /api/auth/me` and listens for centralized 401
  events.
- **Axios client** injects the bearer token, normalizes API errors, and clears the token
  when a request returns 401.
- **Route guards** block unauthenticated access to `/bookings` and non-admin access to
  `/admin`, while the server remains authoritative.
- **Pages** cover login, registration, the event dashboard and filters, event detail and
  booking, booking history and cancellation, and the admin event/seat dashboard.
- **Feature folders** keep pages, reusable components, and endpoint modules close to their
  use rather than creating a deep generic abstraction.
- **Data fetching** is deliberately simple: load on mount, refetch after mutations, with
  abortable requests and explicit loading, error, and empty states. A caching library is
  unnecessary at this scale and is not introduced without a reason.

---

## 7. Runtime topology

### Development

```mermaid
flowchart LR
    DEV[Developer browser] --> VITE[Vite dev server<br/>localhost:5173]
    VITE -->|"Axios base URL + CORS"| API[FastAPI + Uvicorn<br/>localhost:8000]
    API --> DB[(PostgreSQL 19<br/>localhost:5433)]
    TESTS[Pytest] --> TESTDB[(PostgreSQL test DB<br/>event_booking_test)]
```

- The SPA calls the API through `VITE_API_BASE_URL` (default `http://localhost:8000`).
  FastAPI's CORS middleware allows the comma-separated `CORS_ORIGINS` list, which defaults
  to the local Vite origins. There is no development proxy; the CORS path is the same one a
  separately hosted build would use.
- Backend settings come from environment variables (`.env` locally, real environment
  variables in deployment). `.env` is never committed.
- Development uses a **native PostgreSQL 19 Windows service** on port 5433 with separate
  `event_booking` and `event_booking_test` databases. Setup is manual and documented in
  [`SETUP.md`](SETUP.md); the backend runs on an explicit **Python 3.12** virtualenv.
- No Docker or in-memory database is part of the supported development path.

### Production (conceptual)

- Frontend static build served from a static host or CDN.
- FastAPI behind an HTTPS reverse proxy.
- Managed PostgreSQL with backups.
- `VITE_API_BASE_URL` points at the deployed API; secrets stay server-side.

No deployment is required for the assessment; this section exists to keep environment
assumptions explicit.

---

## 8. Error handling contract

| Situation | Status |
| --- | --- |
| Malformed or invalid payload (including invalid ticket/seat counts and inconsistent search ranges) | 422 (FastAPI validation structure or a `detail` message) |
| Missing/invalid/expired token | 401 |
| Authenticated but not allowed, including acting on another user's booking | 403 |
| Resource not found | 404 |
| Business conflict (duplicate code, sold out, insufficient seats, event started, already cancelled, seat overflow, event has bookings) | 409 |

Responses use a consistent `detail` message that the frontend can display directly.
Validation errors keep field-level detail so forms can map messages back to inputs.

---

## 9. Trade-offs worth defending in review

1. **Monolithic repo with `backend/` and `frontend/`** — simplest structure for one
   developer and one deliverable; a monorepo toolchain would add ceremony.
2. **No repository abstraction** — SQLAlchemy sessions already abstract persistence;
   services own the business rules.
3. **Access token in `localStorage`** — simple and reliable for an assessment SPA, with a
   documented XSS trade-off. An httpOnly-cookie design would need CSRF handling and more
   moving parts.
4. **Row locking over optimistic retries** — bookings are short, low-contention writes;
   locking is easier to reason about and provably correct.
5. **Synchronous SQLAlchemy** — straightforward, well understood, and adequate for this
   workload; async would complicate tests without a demonstrated benefit.
6. **JavaScript over TypeScript** — matches the developer's stated strengths and keeps the
   assessment focused on testing and business correctness, not type-system setup.
7. **Event deletion blocked by booking history** — a deliberate interpretation that favours
   data integrity over destructive admin convenience. It is enforced in the service and by
   `ON DELETE RESTRICT`, and the 409 is tested.
8. **403 for non-owner booking access** — honest and test-friendly. Returning 404 would
   hide existence but obscure the real authorization failure; the API is authenticated, so
   403 is appropriate.
