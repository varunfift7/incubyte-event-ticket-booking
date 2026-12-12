# Event Ticket Booking System

A full-stack event ticket booking platform built as the technical assessment for the
**Incubyte Software Craftsperson Apprenticeship** selection process.

> **Project status: Phase 3 — event management implemented, awaiting review.**
> The backend foundation, Alembic migrations, the `users` and `events` tables,
> registration, login, JWT access tokens, role-aware dependencies, and public event
> browsing/admin event CRUD exist. Booking APIs and the frontend do not exist yet.

---

## Project overview

The system will let administrators publish events and let registered users discover,
book, and cancel tickets. It is intentionally scoped around a small, well-understood
domain so that correctness, testing discipline, and code clarity matter more than
feature count.

**Core capabilities (planned):**

- Customer registration and login with JWT authentication
- Public browsing of upcoming events with search and filtering
- Ticket booking with price captured at booking time
- Customer booking history and cancellation with seat restoration
- Admin-only event management and seat replenishment
- Role-based authorization for every privileged operation

The main engineering challenge is not CRUD; it is the set of business rules around
seat inventory, money, ownership, and concurrency. Those rules are the focus of the
test suite and the design.

---

## Assessment objective

The assessment evaluates software craftsmanship rather than raw output. This repository
therefore aims to demonstrate:

1. **Test-Driven Development** — a visible red → green → refactor history, with tests
   written before the code they verify.
2. **Incremental delivery** — small, reviewable phases instead of a single generated
   code dump.
3. **Clean design** — clear separation between HTTP handling, business rules, and
   persistence; SOLID applied where it earns its keep.
4. **Correct handling of business rules** — inventory, pricing, ownership, time, and
   concurrency.
5. **Transparent AI usage** — every AI-assisted commit is labelled, and complete chat
   transcripts are preserved unedited.

---

## Technology stack

| Layer | Technology | Notes |
| --- | --- | --- |
| Language (backend) | Python 3.12 | Explicitly pinned; the machine default is 3.14 |
| Web framework | FastAPI | Automatic OpenAPI docs, dependency injection |
| Validation | Pydantic v2 | Request/response schemas, settings management |
| ORM | SQLAlchemy 2.0 | Typed ORM models and explicit transactions |
| Migrations | Alembic | Schema changes tracked, never `create_all` in production |
| Database | PostgreSQL 16+ | Persistent storage; required by the assessment |
| DB driver | Psycopg 3 | Modern PostgreSQL driver |
| Auth | JWT (PyJWT) + password hashing | Short-lived access tokens, secure hashing |
| Backend tests | Pytest + FastAPI TestClient | Unit and integration tests |
| Frontend | React + Vite | Single-page application |
| Language (frontend) | JavaScript (ES2022) | Zeros TypeScript unless a concrete need appears |
| Styling | Tailwind CSS + CSS3 | Responsive utility-first styling |
| Routing | React Router | Public, customer, and admin routes |
| HTTP client | Axios | Small API wrapper with interceptors |
| Frontend tests | Vitest + React Testing Library | Behaviour-focused component and flow tests |
| Tooling | Ruff, ESLint, Prettier, Git, GitHub | Linting, formatting, version control |

No system software is installed by the assistant. Python dependencies are pinned in
`backend/requirements.txt` and `backend/requirements-dev.txt`.

---

## Features

### Backend API

Implemented in Phases 2 and 3:

- `POST /api/auth/register` — create a customer account
- `POST /api/auth/login` — obtain a JWT access token
- `POST /api/events` — create an event (admin only)
- `GET /api/events` — list upcoming events
- `GET /api/events/search` — search upcoming events by code, name, venue, or category
- `PUT /api/events/:id` — update an event (admin only)
- `DELETE /api/events/:id` — delete an event (admin only)

Planned for later phases:

- `POST /api/events/:id/book` — book one or more tickets
- `POST /api/events/:id/add-seats` — increase available seats (admin only)
- `GET /api/bookings/me` — list the current user's bookings
- `POST /api/bookings/:id/cancel` — cancel the current user's booking

### Frontend

- Login and registration pages
- Upcoming events dashboard with search and filters
- Ticket quantity selection with seat availability feedback
- Sold-out and past-event restrictions reflected in the UI
- "My Bookings" page with cancellation
- Admin dashboard for event create, edit, delete, and seat addition
- Clear, accessible success and error messaging
- Responsive layout for desktop and mobile

---

## Development approach

Development is split into reviewable phases. Each phase has a narrow objective, its own
tests, and a review checkpoint before the next phase begins. Phases 0, 1, and 2 are
implemented pending review; the remaining phases are planned and not yet started.

| Phase | Scope |
| --- | --- |
| 0 | Planning, repository hygiene, documentation |
| 1 | Backend foundation: configuration, database connection, test harness |
| 2 | Alembic and `users` migration, authentication (register, login, JWT, roles) |
| 3 | Event creation and listing, unique event codes, admin authorization |
| 4 | Event search/filter/update/delete |
| 5 | Booking creation, pricing snapshot, seat safety, concurrency control |
| 6 | Customer bookings and cancellation with seat restoration |
| 7 | Admin seat addition and backend hardening |
| 8 | Frontend foundation and auth UI |
| 9 | Customer event dashboard, search, and booking UI |
| 10 | My Bookings and cancellation UI |
| 11 | Admin dashboard UI |
| 12 | QA, documentation, screenshots, test report, submission checklist |

Detailed objectives, deliverables, and exit criteria live in
[`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md).

---

## TDD commitment

Every behaviour is introduced through the Red → Green → Refactor cycle:

1. **Red** — write a failing test that expresses the next required behaviour.
2. **Green** — implement the minimum production code needed to pass it.
3. **Refactor** — remove duplication and improve design while all tests stay green.

Rules this repository follows:

- Production code is never written before a test demands it.
- Business rules, validation, authorization, and persistence behaviour are tested at the
  level where they live. Database rules are tested against a real PostgreSQL database,
  not SQLite or an in-memory substitute.
- Concurrency behaviour is tested with real concurrent transactions.
- Tests assert observable behaviour, not private implementation details.
- A test that has never failed is not trusted; failures are observed before fixes.
- No test output in this repository is fabricated. Reports are generated by actually
  running the suites.

---

## Git workflow

- `main` is the only long-lived branch for this assessment; work is committed in small,
  coherent increments.
- Commit messages follow Conventional Commits (`feat:`, `fix:`, `test:`, `refactor:`,
  `docs:`, `chore:`), with a short imperative subject and a focused body where useful.
- Commits are not created or pushed automatically by the AI assistant; each one is
  reviewed before it is made.
- **No commit exists yet.** The developer verifies the system date and confirms the first
  commit falls after the assessment was received before committing.
- Every commit that involved AI assistance carries an AI co-author trailer.
- Full, unedited AI conversation exports are supplied by the developer and stored in
  [`prompts/`](prompts/README.md).

---

## My AI Usage

AI was used as a pair-programming and mentoring assistant, not as an autonomous
implementer.

**Tools used**

- OpenCode CLI agent (model: Big Pickle) for planning, architecture review, test design,
  and code review.

**How AI is used**

- Drafting plans, documentation, and test scenarios for review.
- Suggesting implementations that the developer reads, questions, and adapts.
- Reviewing code and tests for edge cases and design problems.
- Explaining trade-offs so the developer can defend every decision in an interview.

**How AI is not used**

- The developer does not accept generated code without understanding it.
- AI does not write commits or push code on its own.
- AI output is not presented as hands-on testing that never happened.
- Chat transcripts are not edited or summarised to hide mistakes or rework.

**Traceability**

- Every AI-assisted commit includes an AI co-author trailer.
- The developer exports the complete, unedited conversation to `prompts/` before submission.
  The assistant does not fabricate, reconstruct, or summarize a transcript in its place.
- This section is updated as the project progresses so it reflects actual usage.

---

## Repository layout

```
incubyte-event-ticket-booking/
├── backend/
│   ├── app/
│   │   ├── api/          # health routes and shared dependencies
│   │   ├── core/         # environment-based settings and errors
│   │   ├── db/           # SQLAlchemy engine and connectivity check
│   │   ├── schemas/      # Pydantic response models
│   │   └── main.py       # application factory
│   ├── tests/
│   │   ├── unit/         # no PostgreSQL server required
│   │   └── integration/  # opt-in tests against real PostgreSQL
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── pyproject.toml
│   └── .env.example
├── frontend/             # React + Vite application (added in Phase 8)
├── docs/                 # Plan, architecture, setup, screenshots, test reports
├── prompts/              # Verbatim AI conversation exports (developer-supplied)
├── .gitignore
└── README.md
```

The full proposed structure is documented in
[`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md).

---

## Documentation

- [Project plan](docs/PROJECT_PLAN.md) — scope, phases, folder structure, rules, risks
- [Architecture](docs/ARCHITECTURE.md) — how React, FastAPI, PostgreSQL, and JWT fit together
- [Local setup](docs/SETUP.md) — native PostgreSQL and Python 3.12 on Windows CMD
- [AI transcript policy](prompts/README.md) — what is stored and how it is exported

---

## Setup status

Phases 1 and 2 provide a runnable backend foundation with authentication:

- `GET /health` — liveness check that does not touch the database
- `GET /health/db` — readiness check that executes `SELECT 1` against PostgreSQL
- `POST /api/auth/register` — creates a `USER` account after validating the payload and
  normalizing the email; duplicate emails return `409`
- `POST /api/auth/login` — verifies the password and returns a 30-minute HS256 access token
- Email is the unique account identifier; `full_name` is display-only and there is no
  username field
- `get_current_user` — validates the bearer token and reloads the user and role from
  PostgreSQL on every request; `require_admin` rejects non-admins with `403`
- Alembic migrations create the `users` table; the app never calls `create_all`
- A one-time `python -m app.cli.create_admin` command bootstraps an administrator from
  environment variables
- `POST /api/events` creates an event with a normalized, case-insensitive unique code;
  duplicate codes return `409`
- `GET /api/events` returns only future events ordered by start time
- `GET /api/events/search` searches code, name, venue, and category case-insensitively,
  with optional category and venue filters, while excluding past events
- `PUT /api/events/:id` applies validated partial updates; `DELETE /api/events/:id`
  removes an event and returns `204`
- Event mutations require an authenticated `ADMIN`; public listing and search remain open
- Environment-based settings via Pydantic Settings, with clear startup errors that do not
  expose credential values
- SQLAlchemy engine created from `DATABASE_URL` and disposed on shutdown

Booking models, their APIs, and the frontend do not exist yet. The booking-history
protection for event deletion (BR-16) will be added with the `bookings` table.

Exact Windows CMD setup, migration, admin bootstrap, run commands, and test commands are in
[`docs/SETUP.md`](docs/SETUP.md).

**Current verified test state (Phase 3):** 85 tests pass against the real PostgreSQL 19
instance on port 5433 — 39 unit tests and 46 integration tests. Authentication coverage
includes password hashing, JWT validity/expiry/tampering, duplicate email, invalid
payloads, wrong credentials, database role reload, and admin enforcement. Event coverage
includes schema validation, the migration, admin-only mutations, duplicate codes,
case-insensitive search, wildcard escaping, upcoming-only filtering, partial updates,
not-found handling, and public browsing. No test is skipped and none uses SQLite or a
mocked database.

No screenshots or test reports exist yet. They are produced from real runs in later phases
and finalized in Phase 12.
