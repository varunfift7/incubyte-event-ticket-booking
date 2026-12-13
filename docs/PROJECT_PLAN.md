# Project Plan — Event Ticket Booking System

This document is the working plan for the Incubyte Software Craftsperson Apprenticeship
technical assessment. It defines scope, architecture, phases, rules, and testing strategy
so that each implementation phase has an explicit, reviewable target.

> **Current status: all implementation phases complete; verification and documentation
> finished.** Nothing has been pushed, and no screenshots or deployment were produced.

---

## 1. Assessment requirements summary

### 1.1 Functional scope

| Area | Requirement |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` |
| Events | Create (admin), list upcoming, search/filter, update (admin), delete (admin) |
| Bookings | Book tickets, add seats (admin), list own bookings, cancel own booking |
| Event data | Unique ID, unique event code, name, venue, category, date/time, price, available seats |
| Roles | Admin and normal user; admin endpoints reject normal users |
| Frontend | Responsive SPA covering auth, browsing, booking, cancellations, and admin CRUD |
| Persistence | PostgreSQL; in-memory storage is explicitly not acceptable as the application DB |

### 1.2 Business rules (authoritative list)

| ID | Rule |
| --- | --- |
| BR-01 | Event codes are unique; duplicates are rejected with a clear error. |
| BR-02 | Ticket count is a whole number and at least 1. |
| BR-03 | A booking cannot exceed the event's available seats. |
| BR-04 | An invalid booking must not change available seats. |
| BR-05 | Past events cannot be booked. |
| BR-06 | A successful booking stores user, event, ticket count, total price, booking time, and status. |
| BR-07 | Total price uses the ticket price at the moment of booking. |
| BR-08 | Only the booking owner can cancel their booking. |
| BR-09 | Cancellation is allowed only before the event starts. |
| BR-10 | Cancelling restores the booked seats. |
| BR-11 | A booking cannot be cancelled twice. |
| BR-12 | Concurrent bookings must never oversell seats. |
| BR-13 | Admin-only endpoints must reject non-admin users. |
| BR-14 | Seat additions must be positive whole numbers. |
| BR-15 | Data shown to a customer is limited to their own bookings. |
| BR-16 | An event that already has bookings (confirmed or cancelled) cannot be deleted; the attempt returns 409 and the event is preserved. This is a deliberate interpretation, not an explicit assessment line item. |
| BR-17 | A user who attempts to cancel a booking they do not own receives 403; the booking and seat count are unchanged. If a single-booking read endpoint is ever added, it follows the same 403 rule. |

### 1.3 Deliberate rule interpretations

The assessment leaves a few behaviours unspecified. These interpretations are recorded so
they can be explained and defended, not discovered by accident:

1. **Deletion is blocked by booking history (BR-16).** A hard delete would orphan booking
   records or silently erase history. Returning 409 keeps the event and its bookings
   intact. The database enforces this with `ON DELETE RESTRICT`.
2. **Non-owner access is 403, not 404 (BR-17).** The API is authenticated, and 403 states
   the truth ("you may not act on this booking") without pretending the resource does not
   exist. This is tested, not merely documented.
3. **Event codes are supplied by the admin and normalized.** The duplicate-code
   requirement implies user-provided codes; they are trimmed and uppercased before the
   uniqueness check so `EVT-1` and ` evt-1 ` collide.
4. **Cancellation is rejected, not ignored, on a second attempt (BR-11).** A second cancel
   returns 409 and must not add seats again, which is safer than a silent success.

### 1.4 Non-functional expectations

- Test-driven development with a genuine red → green → refactor history.
- Frequent, descriptive commits and a clean README.
- Responsive, accessible UI with explicit loading and error states.
- No fabricated tests, coverage, or test reports.

### 1.5 Explicit non-goals for this assessment

These are intentionally out of scope unless a later phase is approved to include them:

- Payments, refunds, and payment gateway integration
- Email delivery, verification, and password reset
- Social login, refresh-token rotation, and token revocation lists
- Event images/uploads, seat maps, categories management
- Notifications, waitlists, discount codes, and multi-currency pricing
- Horizontal scaling, caching layers, and background job queues
- Rate limiting and audit-log infrastructure
- Full WCAG certification (baseline accessibility is still expected)

---

## 2. Architecture overview

The system is a three-tier application:

```
React SPA (Vite, Tailwind, React Router)
        │  HTTPS + JSON, Bearer JWT
        ▼
FastAPI application (routers → services → SQLAlchemy models)
        │  SQL over Psycopg 3, explicit transactions
        ▼
PostgreSQL 16+ (users, events, bookings; constraints + indexes)
```

Backend responsibilities are split into three layers:

| Layer | Responsibility | Must not contain |
| --- | --- | --- |
| Routers (`app/api/`) | HTTP parsing, status codes, dependency wiring | Business decisions, direct complex queries |
| Services (`app/services/`) | Business rules, authorization checks, transaction orchestration | HTTP-specific objects |
| Models / DB (`app/models/`, `app/db/`) | Persistence, constraints, indexes | Request validation or HTTP concerns |

Pydantic schemas (`app/schemas/`) define the API contract and validate input shape.
Database constraints provide a second line of defence for invariants such as
`available_seats >= 0` and unique event codes.

Detailed request flows and diagrams: [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## 3. Proposed folder structure

```
incubyte-event-ticket-booking/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                 # FastAPI app factory, middleware, router registration
│   │   ├── core/                   # settings, security (hashing, JWT), logging
│   │   ├── db/                     # engine, session factory, base model
│   │   ├── models/                 # SQLAlchemy ORM models
│   │   ├── schemas/                # Pydantic request/response models
│   │   ├── api/                    # routers: auth, events, bookings, dependencies
│   │   └── services/               # business rules and transaction logic
│   ├── alembic/
│   │   └── versions/               # migration history
│   ├── tests/
│   │   ├── conftest.py             # app, database, and auth fixtures
│   │   ├── unit/                   # pure rule and validation tests
│   │   └── integration/            # API + real PostgreSQL tests
│   ├── alembic.ini
│   ├── pyproject.toml
│   ├── requirements.txt or uv.lock
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── api/                    # Axios client, endpoint modules
│   │   ├── auth/                   # auth context/provider, route guards
│   │   ├── components/             # reusable UI components
│   │   ├── pages/                  # route-level pages
│   │   ├── hooks/                  # shared hooks
│   │   ├── utils/                  # formatting, validation helpers
│   │   └── test/                   # test setup and fixtures
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
├── docs/
│   ├── PROJECT_PLAN.md
│   ├── ARCHITECTURE.md
│   ├── SETUP.md                    # native PostgreSQL + Python 3.12 setup
│   ├── screenshots/                # optional; no screenshots were captured
│   └── test-reports/               # generated JUnit/HTML reports (later phases)
├── prompts/
│   ├── README.md
│   └── YYYY-MM-DD-phase-N-*.md     # verbatim AI conversation exports
├── .gitignore
└── README.md
```

**Decision — no generic repository layer.** SQLAlchemy already provides a data-access
abstraction. Adding repositories on top would duplicate it without a concrete need. If a
service grows complex enough to justify extraction, it will be refactored then, with tests
covering the change.

---

## 4. Planned development phases

Each phase ends with: tests passing, documentation updated, a review checkpoint, and
one or more reviewed commits. Later-phase work is not pulled forward.

### Phase 0 — Planning and repository setup (complete)

- **Objective:** Establish scope, conventions, and repository hygiene.
- **Deliverables:** `.gitignore`, `README.md`, this plan, architecture and setup documents,
  AI transcript policy.
- **Exit criteria:** Files reviewed; repository contains no application code. **Met.**

### Phase 1 — Backend foundation (implemented)

- **Objective:** A runnable, testable FastAPI skeleton backed by PostgreSQL.
- **Prerequisites:** Native PostgreSQL on Windows, set up manually per
  [`SETUP.md`](SETUP.md); Python 3.12 virtualenv. Nothing is installed by the assistant.
- **Scope:** Python project metadata, dependency pinning, settings from environment,
  SQLAlchemy engine creation, app factory, liveness (`GET /health`) and database readiness
  (`GET /health/db`) endpoints, pytest harness, opt-in PostgreSQL integration tests,
  lint/format configuration.
- **Tests first:** Health endpoint; settings validation and safe failure messages;
  PostgreSQL URL validation; database connectivity success (real PostgreSQL) and failure
  paths; no credential leakage in responses.
- **Exit criteria:** Unit tests pass without PostgreSQL; integration tests use real
  PostgreSQL or skip with an explicit reason; app starts without opening a connection;
  no domain models yet. **Met.** The PostgreSQL integration tests run against the real
  PostgreSQL 19 instance on port 5433.
- **Deferred:** Alembic is moved to Phase 2 so the first migration creates a real table
  instead of an empty baseline.

### Phase 2 — Users, registration, login, and roles (implemented)

- **Objective:** Identity and authorization primitives.
- **Scope:** Alembic initialisation and the `users` table migration, password hashing, JWT
  issuance/verification, register/login endpoints, `get_current_user` and `require_admin`
  dependencies, admin bootstrap command. Accounts are identified by email only; there is
  no username field, so username uniqueness does not apply.
- **Tests first:** Duplicate email, password policy, wrong credentials, token validation
  and expiry, role enforcement, password never returned or logged. Migration tests apply
  Alembic to a clean test database.
- **Exit criteria:** Admin and customer tokens behave correctly; admin-only dependency
  rejects normal users; the `users` migration applies cleanly to PostgreSQL. **Met.**
  Real-PostgreSQL tests cover registration, hashing, duplicate email,
  login, token validation and expiry, database role reload, and admin enforcement.

### Phase 3 — Event management (implemented)

- **Objective:** Admins can manage events; anyone can discover upcoming events.
- **Scope:** `events` table migration, Pydantic create/update/response schemas,
  case-insensitive unique event code, admin-only create/update/delete, public upcoming
  listing ordered by start time, and public search by code/name/venue/category with
  optional category and venue filters.
- **Tests first:** Duplicate event code (including case/whitespace variants), invalid
  price/seats/past date, admin-only mutations, partial updates, not-found handling,
  upcoming-only listing, case-insensitive search, and SQL wildcard escaping.
- **Exit criteria:** BR-01 and BR-13 covered; unique constraint enforced in both service
  and database; search deterministic; all event endpoints pass against PostgreSQL.
  **Met.**
- **Deferred:** BR-16 (delete rejected when any booking exists) was completed with the
  `bookings` table in Phase 5.

### Phase 4 — Event filtering refinements (implemented)

- **Objective:** Extend discovery beyond the Phase 3 search surface.
- **Scope:** Date-range and price-range filters, pagination, and deterministic ordering.
- **Tests first:** Filter combinations, empty results, invalid ranges, and deterministic
  ordering.
- **Exit criteria:** Search behaviour documented and deterministic without breaking the
  existing event contract. **Met.** Results remain ordered by start time with an id
  tie-breaker; additional sort modes were not added because no requirement demanded them.

### Phase 5 — Booking creation and concurrency safety (implemented)

- **Objective:** Correct, race-free ticket booking.
- **Scope:** `bookings` table migration, booking transaction with row locking, price
  snapshot, seat decrement, sold-out and past-event rejection, status initialization.
- **Tests first:** BR-02 through BR-07, sold-out boundaries, price snapshot after event
  price change, concurrent last-seat race, no seat change on failure.
- **Exit criteria:** A real concurrent test proves no overbooking and no negative seats.
  **Met:** two threads compete for the last seat; exactly one succeeds.

### Phase 6 — Customer bookings and cancellation (implemented)

- **Objective:** Customers can view and cancel their own bookings.
- **Scope:** `GET /api/bookings/me`, cancellation endpoint, ownership check, cancellation
  deadline, status transition, seat restoration, cancelled-at timestamp.
- **Tests first:** BR-08 through BR-11, BR-15, BR-17; cancellation exactly at the boundary;
  double cancel; cancelling after start; restoring seats only once; cancelling another
  user's booking returns 403 and leaves booking and seats unchanged.
- **Exit criteria:** Cancellation is atomic and idempotent-by-rejection (second attempt
  fails without side effects); non-owner attempts are proven to return 403. **Met.**

### Phase 7 — Admin seat addition and backend hardening (implemented)

- **Objective:** Finish the backend surface and close edge cases.
- **Scope:** `POST /api/events/:id/add-seats`, response consistency, error envelope review,
  OpenAPI examples, pagination evaluation, final backend regression pass.
- **Tests first:** BR-14, admin-only enforcement, not-found event, overflow sanity,
  boundary values (1 seat, very large counts).
- **Exit criteria:** Every assessment endpoint implemented and covered; full backend suite
  green against PostgreSQL. **Met.**

### Phase 8 — Frontend foundation and authentication UI (implemented)

- **Objective:** A working SPA shell with authentication.
- **Scope:** Vite + React + Tailwind + React Router setup, API client with token handling,
  auth context, login/register pages, protected and role-guarded routes, Vitest/RTL/
  user-event setup.
- **Tests first:** Form validation, successful login redirect, invalid credentials message,
  logout clearing state, protected-route redirect.
- **Exit criteria:** Auth flows work against the real backend; frontend tests run in CI-style
  headless mode.

### Phase 9 — Customer event dashboard and booking UI (implemented)

- **Objective:** Browse, filter, and book tickets.
- **Scope:** Upcoming events grid, search/filter controls, event detail or booking panel,
  quantity selector, sold-out and past states, booking feedback, loading/empty/error states.
- **Tests first:** Rendering event data, filter debounce/behaviour, quantity bounds,
  sold-out disabled state, successful booking refresh, API error display.
- **Exit criteria:** A customer can discover and book an event end to end.

### Phase 10 — My Bookings and cancellation UI (implemented)

- **Objective:** Customer booking management.
- **Scope:** Booking list with status, cancellation action with confirmation, optimistic or
  refetch update, disabled cancellation after event start.
- **Tests first:** List rendering, cancel success updates status, cancel failure message,
  past-event cancellation disabled, empty state.
- **Exit criteria:** BR-08 through BR-11 visible and enforced in the UI.

### Phase 11 — Admin dashboard UI (implemented)

- **Objective:** Admin event and inventory management.
- **Scope:** Event table, create/edit forms, delete confirmation, add-seats control, admin
  route protection, validation feedback mirroring backend rules.
- **Tests first:** Admin-only route access, create success/error, duplicate code message,
  edit prefill, delete confirmation, add-seats validation.
- **Exit criteria:** All admin operations usable without direct API calls.

### Phase 12 — QA, documentation, and submission (verification complete; screenshots not captured)

- **Objective:** Submission-ready repository.
- **Scope:** Full regression run, responsive/accessibility review, test documentation,
  README completion, AI usage section finalized, prompt exports verified, assessment
  checklist.
- **Tests first:** N/A; this phase is verification and documentation.
- **Exit criteria:** Documented commands reproduce a green backend and frontend suite.
  **Met.** Screenshots and deployment were not produced and are not claimed.

---

## 5. Backend responsibilities

1. **Contract enforcement** — validate all request payloads with Pydantic and return
   consistent, client-readable errors.
2. **Authorization** — authenticate every protected request, load the current user, and
   enforce role and ownership rules server-side. The UI is never the authority.
3. **Business rules** — implement BR-01 through BR-17 in services, not in routers. This
   includes refusing event deletion when booking history exists (BR-16) and returning 403
   for non-owner booking access (BR-17).
4. **Transactional integrity** — booking and cancellation each run in a single transaction
   with explicit locking; failures roll back completely.
5. **Persistence** — schema managed exclusively through Alembic migrations.
6. **Time handling** — store UTC timestamps; compare against a single server-side "now".
7. **Observability** — predictable logging of failures without leaking passwords or tokens.

### Planned API contract (shape, not final code)

| Method | Path | Access | Success | Key failures |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | 201 user (no password) | 409 duplicate email, 422 invalid payload |
| POST | `/api/auth/login` | Public | 200 access token | 401 bad credentials |
| GET | `/api/auth/me` | Authenticated | 200 current user | 401 |
| POST | `/api/events` | Admin | 201 event | 403, 409 duplicate code, 422 |
| GET | `/api/events` | Public | 200 upcoming events (`limit`, `offset`) | 422 invalid pagination |
| GET | `/api/events/search` | Public | 200 filtered events | 422 invalid filter |
| GET | `/api/events/:id` | Public | 200 event | 404 |
| PUT | `/api/events/:id` | Admin | 200 event | 403, 404, 409 duplicate code, 422 |
| DELETE | `/api/events/:id` | Admin | 204 (no body) | 403, 404, 409 any booking exists |
| POST | `/api/events/:id/book` | Customer | 201 booking | 409 sold out or started, 404, 422 |
| POST | `/api/events/:id/add-seats` | Admin | 200 event | 403, 404, 409 overflow, 422 |
| GET | `/api/bookings/me` | Customer | 200 own bookings | 401 |
| POST | `/api/bookings/:id/cancel` | Owner | 200 booking | 403 non-owner, 404 missing, 409 already cancelled or started |

Use FastAPI's default `detail` error field for clarity and low ceremony. Validation errors
keep FastAPI's structured 422 format; business conflicts return 409 with a human-readable
message. Status-code choices are recorded here and enforced by tests in the phase that
introduces each endpoint.

**Deletion contract (BR-16).** `DELETE /api/events/:id` returns 409 when at least one
booking row references the event, whether that booking is `CONFIRMED` or `CANCELLED`. The
event is left untouched. This protects booking history and makes the frontend message
unambiguous ("This event has bookings and cannot be deleted").

Implemented: all endpoints in the table above. Event listing and search use `limit`
(1–100) and `offset`; search adds `date_from`, `date_to`, `min_price`, and `max_price`,
rejects inverted ranges with 422, and orders by start time with an id tie-breaker. Booking
and cancellation run in transactions with row locks. Event deletion is guarded by booking
history in both the service and the database (BR-16).

---

## 6. Frontend responsibilities

1. **Route structure** — `/login`, `/register`, `/events`, `/bookings`, `/admin` with
   guarded routes and role-aware navigation.
2. **API boundary** — one Axios instance, base URL from environment, bearer token
   injection, central 401 handling, normalized error messages.
3. **State** — auth context for identity; local component state for forms; refetch after
   mutations for consistency. No global store unless complexity demands it.
4. **UX rules** — disable booking for sold-out or past events; validate quantity client-side
   while treating the server as authoritative; show explicit success, error, loading, and
   empty states.
5. **Responsive design** — mobile-first layout, usable admin tables on small screens.
6. **Accessibility** — labelled inputs, keyboard-operable controls, visible focus, status
   messages announced where practical.

---

## 7. Database entities

### users

| Column | Type | Notes |
| --- | --- | --- |
| id | bigint PK | |
| email | varchar unique | Normalized lowercase |
| password_hash | varchar | Never exposed by the API |
| full_name | varchar | |
| role | enum (`ADMIN`, `USER`) | Default `USER` |
| created_at | timestamptz | UTC |

### events

| Column | Type | Notes |
| --- | --- | --- |
| id | bigint PK | |
| code | varchar unique | Normalized uppercase; unique index |
| name | varchar | |
| venue | varchar | |
| category | varchar | Filterable |
| starts_at | timestamptz | UTC; drives past/upcoming rules |
| ticket_price | numeric(10,2) | Decimal only, never float |
| available_seats | integer | `CHECK (available_seats >= 0)` |
| created_at / updated_at | timestamptz | UTC |

### bookings

| Column | Type | Notes |
| --- | --- | --- |
| id | bigint PK | |
| user_id | bigint FK → users | Indexed |
| event_id | bigint FK → events, `ON DELETE RESTRICT` | Indexed; blocks event deletion (BR-16) |
| ticket_count | integer | `CHECK (ticket_count >= 1)` |
| unit_price | numeric(10,2) | Snapshot at booking time |
| total_price | numeric(10,2) | `unit_price × ticket_count` |
| status | enum (`CONFIRMED`, `CANCELLED`) | Default `CONFIRMED` |
| booked_at | timestamptz | Server time |
| cancelled_at | timestamptz nullable | Set once on cancellation |

Deliberately not included yet: seat category tiers, payments, event capacity separate from
available seats. See the decision log in §10 for status.

---

## 8. Testing strategy

### 8.1 The loop

For each behaviour:

1. Write the smallest failing test that describes it (Red).
2. Run it and confirm the failure is the expected one.
3. Write the minimum implementation (Green).
4. Refactor tests and production code with the suite green.
5. Commit the coherent increment.

### 8.2 Backend

- **Unit tests** — pure rules: code normalization, price calculation, quantity validation,
  time-window checks, state transitions.
- **Integration tests** — FastAPI `TestClient` against a real PostgreSQL test database:
  routing, auth dependencies, status codes, persistence, and constraints. Tests skip with an
  explicit reason when `TEST_DATABASE_URL` is absent, and fail when it is configured but the
  database is unreachable.
- **Migration tests** — apply Alembic migrations to a clean database, so the tested schema
  is the deployed schema.
- **Transaction isolation** — each test runs in a rolled-back transaction or a freshly
  truncated schema; tests must be order-independent.
- **Concurrency test** — two or more threads with independent sessions attempt to book the
  final seat simultaneously. Assert exactly one success, one clear failure, zero negative
  seats, and exactly one booking row. This test is repeated enough to be meaningful.
- **Authorization matrix** — for every protected endpoint: no token → 401, customer token
  → 403 where admin is required, non-owner cancel → 403, and valid role/owner → success.
- **Deletion policy** — deleting an event with confirmed bookings and with only cancelled
  bookings both return 409 and leave the event intact; deleting an event with no bookings
  succeeds. The FK `ON DELETE RESTRICT` is exercised directly as a second line of defence.

No mocking of the database for rules that depend on database behaviour. External services
do not exist in this system, so mocks are rarely needed at all.

### 8.3 Frontend

- **Component tests** with RTL: forms, validation messages, conditional rendering.
- **Flow tests** with the API endpoint modules mocked at the network boundary using
  `vi.mock`; internal hooks and components are not mocked. MSW was considered but not used.
- **Error-path tests** are mandatory: server validation errors, cancellation conflicts,
  sold-out states, and empty results. The Axios 401 interceptor is implemented in the shared
  client; route protection is tested through the guard.
- **No snapshot-only tests** as a substitute for behavioural assertions.
- **Manual checks** for responsive layout and keyboard navigation before submission.

### 8.4 Reporting

- Final results, commands, and known gaps are recorded in [`TESTING.md`](TESTING.md) from
  real runs.
- JUnit XML and coverage reports were **not** generated for this submission; no test report
  files are claimed to exist.
- Test counts in the README and `TESTING.md` come from the actual runs described there.

---

## 9. Risks and edge cases

### 9.1 Technical risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Python 3.14 is the machine default, newer than some library support | Dependency or driver incompatibility | Create the venv explicitly with Python 3.12; verify `python --version` inside it (D-03 resolved) |
| PostgreSQL is not yet installed and differs across machines | Cannot reproduce setup | Follow the native Windows setup steps in [`SETUP.md`](SETUP.md); record versions in the README (D-02 resolved) |
| Concurrency test flakiness | False confidence or noisy suite | Use explicit barriers and row locks; assert invariants, not timing |
| Alembic autogenerate drift | Tested schema differs from migrations | Review migrations; apply them in tests rather than `create_all` |
| Timezone mistakes | Past events bookable or cancellation misjudged | Store UTC, compare server-side, test boundaries with fixed clocks |
| Decimal handling | Price rounding errors | `Numeric(10,2)` + `Decimal` end to end; never float |
| Token storage in browser | XSS exposure | Short-lived tokens, no sensitive data in payload, documented trade-off |
| Tailwind v4 vs v3 configuration differences | Setup churn | Tailwind 3.4 is used with the PostCSS plugin; the version is pinned in `frontend/package.json` |
| Windows development environment | Path/script differences | Use cross-platform commands; document PowerShell variants |

### 9.2 Edge cases to cover explicitly

- Ticket count: `0`, `-1`, fractional (`1.5`), string, missing, very large number.
- Booking exactly the remaining seats; booking one more than remaining.
- Sold out event; event starting in the past; event starting within seconds.
- Duplicate event codes differing only by case or surrounding whitespace.
- Duplicate registration email, including case variants.
- Price change between listing and booking (total must use booking-time price).
- Cancel after event start; cancel twice concurrently; cancel another user's booking (403).
- Admin deletes an event that has confirmed bookings, or only cancelled bookings (409 in
  both cases); deletes an event with no bookings (success).
- Invalid, expired, malformed, and missing tokens.
- Customer calling admin endpoints, and admin calling customer-only endpoints.
- Network failure and slow responses in the UI; double-click submit protection.
- Empty search results; invalid date/price ranges; unknown category.

### 9.3 Phase 0 environment findings

Observed on the development machine during Phase 0; updated during Phases 1 and 2:

- Python 3.12, 3.13, and 3.14 are installed; 3.14 is the machine default. **Decision: use
  Python 3.12 explicitly** for the backend virtualenv (D-03). `backend\.venv` was created
  with Python 3.12 and dependencies were installed into it.
- Node.js 24 and npm 11 are available.
- PostgreSQL is installed and running natively: **17 on port 5432** and **19 on port 5433**.
  The 19 client (`psql`) is not on `PATH` but exists under
  `C:\Program Files\PostgreSQL\19\bin`. **Decision: use a native Windows PostgreSQL
  instance**; setup and exact CMD commands are in [`SETUP.md`](SETUP.md) (D-02).
- The application and test databases now exist on the PostgreSQL 19 instance at port 5433.
  Credentials are supplied through `backend\.env`, which is excluded from Git; the
  real-PostgreSQL integration suite runs rather than being skipped or faked.
- The Git repository has local commits on `main` and the configured remote has no pushed
  branches. Nothing has been pushed.
- Commits were created in focused milestones after the relevant checks passed, each with the
  AI co-author trailer.

---

## 10. Decisions and status

### 10.1 Resolved (developer decisions, Phases 0 and 2)

| # | Decision | Resolution |
| --- | --- | --- |
| D-02 | PostgreSQL environment | Native PostgreSQL on Windows, set up manually per `docs/SETUP.md`; **PostgreSQL 19 on port 5433** is used for the application and test databases |
| D-03 | Python runtime | Python 3.12 explicitly for the backend virtualenv |
| D-04 | Admin bootstrap | One-time CLI command `python -m app.cli.create_admin` reads `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_FULL_NAME` from the environment and creates one ADMIN account; no hardcoded credentials |
| D-05 | Event deletion with bookings | Reject with 409; event preserved; `ON DELETE RESTRICT` (BR-16) |
| D-06 | Ownership failure status | 403 for another user's booking on access or cancellation (BR-17) |
| D-11 | Auth token lifetime | 30-minute access token, no refresh token; an expired token produces `401` and the client returns to login |
| D-12 | JWT role claim vs DB lookup | The token carries only the user id subject; role and account state are reloaded from PostgreSQL on every authenticated request |
| C-01 | AI transcripts | Requirement stays; developer exports the full conversation before submission; no fabricated or summarized transcript |
| C-02 | First commit date | The first commit was created after the repository was received; commit history is local and unpushed |
| C-03 | Screenshots and reports | Not produced for this submission; no screenshot or generated test-report file is claimed |

### 10.2 Resolved during implementation

| # | Decision | Resolution |
| --- | --- | --- |
| D-01 | Frontend language | JavaScript (ES2022) with Vite and React |
| D-07 | Zero-price events | `ticket_price >= 0`; free events are allowed and the booking total is 0 |
| D-08 | Seat capacity | No separate capacity field; `add-seats` increments `available_seats` under a row lock and rejects integer overflow |
| D-09 | Token storage | `localStorage` with a 30-minute access token; documented XSS trade-off |
| D-10 | API client | Axios with a shared instance, bearer injection, normalized errors, and centralized 401 handling |

All assessment phases are now implemented; no decision is waiting on approval.

---

## 11. Definition of done for the assessment

- All required endpoints implemented, tested, and documented in OpenAPI.
- Every business rule (BR-01 through BR-17) has at least one test that would fail if the
  rule were removed, including the deliberate deletion (409) and ownership (403)
  interpretations.
- Backend suite green against PostgreSQL; frontend suite green under Vitest.
- Responsive UI covers auth, events, booking, cancellation, and admin flows.
- README explains setup, architecture, TDD approach, and AI usage, with a verified native
  PostgreSQL 16+ and Python 3.12 setup path.
- Screenshots and generated test reports are **not** included because they were not
  produced; documented test results come from real runs recorded in
  [`TESTING.md`](TESTING.md).
- Complete unedited AI chat exports supplied by the developer in `prompts/`; no fabricated
  or summarized transcript.
- Commit history reads as a coherent development story with AI co-author trailers. Commits
  are local; nothing has been pushed.
- No secrets, local environment files, or generated dependencies committed.
