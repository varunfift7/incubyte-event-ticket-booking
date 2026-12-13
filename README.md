# Event Ticket Booking System

A full-stack event ticket booking platform built as the technical assessment for the
**Incubyte Software Craftsperson Apprenticeship** selection process.

> **Project status: implemented — backend, frontend, and tests complete.**
> The API implements authentication, event CRUD/search, seat management, booking,
> cancellation, and booking-history deletion protection. The React SPA implements
> customer and admin flows against the real API. Nothing has been pushed to GitHub.
> Screenshots were not captured; no deployment was performed.

---

## Project overview

The system will let administrators publish events and let registered users discover,
book, and cancel tickets. It is intentionally scoped around a small, well-understood
domain so that correctness, testing discipline, and code clarity matter more than
feature count.

**Core capabilities (implemented):**

- Customer registration and login with JWT authentication
- Public browsing of upcoming events with search, date/price filters, and pagination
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
| ORM | SQLAlchemy 2.1 | Typed ORM models and explicit transactions |
| Migrations | Alembic | Schema changes tracked, never `create_all` in production |
| Database | PostgreSQL 16+ | PostgreSQL 19 on port 5433 is used locally |
| DB driver | Psycopg 3 | Modern PostgreSQL driver |
| Auth | JWT (PyJWT) + password hashing | 30-minute access tokens, Argon2id hashing |
| Backend tests | Pytest + FastAPI TestClient | Unit and real-PostgreSQL integration tests |
| Frontend | React 18 + Vite 8 | Single-page application |
| Language (frontend) | JavaScript (ES2022) | No TypeScript |
| Styling | Tailwind CSS 3 + CSS3 | Responsive utility-first styling, Framer Motion, Lucide icons |
| Routing | React Router 7 | Public, customer, and admin routes |
| HTTP client | Axios | Bearer-token injection and centralized error handling |
| Frontend tests | Vitest 5 + React Testing Library | Behaviour-focused component and flow tests |
| Tooling | Ruff, Git, GitHub | Linting, formatting, version control |

No system software is installed by the assistant. Python dependencies are pinned in
`backend/requirements.txt` and `backend/requirements-dev.txt`.

---

## Features

### Backend API

Implemented:

- `POST /api/auth/register` — create a customer account
- `POST /api/auth/login` — obtain a JWT access token
- `GET /api/auth/me` — return the authenticated user
- `POST /api/events` — create an event (admin only)
- `GET /api/events` — list upcoming events with `limit`/`offset` pagination
- `GET /api/events/search` — search by text, category, venue, date range, and price range
- `GET /api/events/admin` — list all events with booking counts, tickets sold, and revenue (admin only)
- `GET /api/events/:id` — read one event
- `PUT /api/events/:id` — update an event (admin only)
- `DELETE /api/events/:id` — delete an event with no booking history (admin only)
- `POST /api/events/:id/book` — book one or more tickets with a price snapshot
- `POST /api/events/:id/add-seats` — increase available seats (admin only)
- `GET /api/bookings/me` — list the current user's bookings
- `POST /api/bookings/:id/cancel` — cancel the current user's booking and restore seats

### Frontend

- Dark obsidian & coral-orange editorial SPA with `Syne` + `Plus Jakarta Sans` typography and Framer Motion animations
- Login and registration pages with client-side validation, password visibility toggle, and role-aware redirect
- Events landing page with live next-event countdown timer, spotlight carousel, category showcase cards, interactive nearby venue radar map, and dedicated text, venue, category, date, and price filters plus pagination
- Event detail page with interactive seat-slot picker, quantity stepper controls, payment preference selector, live subtotal in Indian Rupees (`₹`), and digital ticket pass modal
- Sold-out and past-event restrictions reflected in the UI
- "My Bookings" page with summary stats, status filter tabs, digital ticket pass viewer, and accessible cancellation confirmation
- Admin dashboard with live KPI overview, event search/status filtering, create/edit/delete, quick seat replenishment, and booking-history protection
- Clear success, error, skeleton loading, and empty states with responsive mobile drawer navigation and keyboard-operable controls

---

## Development approach

Development was split into reviewable phases. Each phase had a narrow objective and its own
tests. Phases 0–11 are implemented; Phase 12 verified the suites and updated the
documentation. Screenshots were not captured.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Planning, repository hygiene, documentation | Complete |
| 1 | Backend foundation: configuration, database connection, test harness | Complete |
| 2 | Alembic and `users` migration, authentication (register, login, JWT, roles) | Complete |
| 3 | Event creation and listing, unique event codes, admin authorization | Complete |
| 4 | Event search/filter/update/delete, date/price filters, pagination | Complete |
| 5 | Booking creation, pricing snapshot, seat safety, concurrency control | Complete |
| 6 | Customer bookings and cancellation with seat restoration | Complete |
| 7 | Admin seat addition and backend hardening | Complete |
| 8 | Frontend foundation and auth UI | Complete |
| 9 | Customer event dashboard, search, and booking UI | Complete |
| 10 | My Bookings and cancellation UI | Complete |
| 11 | Admin dashboard UI | Complete |
| 12 | QA, documentation, test verification | Complete (no screenshots or deployment) |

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
- Commits are made only after the relevant checks pass. Nothing is pushed without explicit
  permission; the repository currently has local commits only.
- Every commit that involved AI assistance carries an AI co-author trailer.
- Full, unedited AI conversation exports are supplied by the developer and stored in
  [`prompts/`](prompts/README.md).

---

## My AI Usage

AI was used as a pair-programming and mentoring assistant, not as an autonomous
implementer.

**Tools used**

- **OpenCode CLI agent** (`DeepSeek V4.1 Flash Free`) — used during Phases 0–12 for initial
  planning, architecture review, TDD test design, backend/frontend scaffolding, and code
  review.
- **Antigravity (Google Gemini)** — used for auditing role/permission boundaries, hardening
  registration schemas and admin endpoints, building the sample event seeder, redesigning the
  React SPA into a dark editorial ticketing interface, generating local visual assets,
  formatting pricing in Indian Rupees (`₹`), and expanding test coverage.

**How AI was used**

- **API & role hardening**: Reviewed role checks and `RegisterRequest` validation against the
  assessment requirements, adding `extra="forbid"` to reject privilege-escalation payloads
  and designing `GET /api/events/admin` for real booking metrics.
- **TDD & test authoring**: Drafted integration and component tests (e.g., admin metrics
  authorization, registration extra-field rejection, idempotent event seeding, role-based
  navigation, booking slot picker, payment preference selector, and ticket pass modal) and
  ran them against real PostgreSQL and Vitest.
- **UI/UX redesign & visual assets**: Iterated on layout hierarchy, Framer Motion
  micro-interactions, countdown timer, interactive nearby venue radar map, digital ticket
  passes, and generated local hero/poster/editorial images bundled with Vite.
- **Debugging & verification**: Diagnosed Vitest JSDOM timeouts under parallel load, fixed
  multi-element RTL query ambiguities, and verified all suites and production builds after
  edits.

**Impact on workflow (reflection)**

AI significantly accelerated boilerplate creation, CSS/Tailwind visual polish, and
exhaustive edge-case brainstorming—especially for responsive dark-theme components and test
scenarios. However, relying on AI without verification would have introduced subtle bugs
(such as parallel JSDOM test timeouts, duplicate text matches in RTL, or empty local
databases). Keeping a strict TDD loop, running real PostgreSQL integration tests instead of
mocks, and verifying every UI and backend claim directly ensured high code quality and
reliability.

**How AI is not used**

- The developer does not accept generated code without understanding and testing it.
- AI output is not presented as hands-on testing that never happened.
- Chat transcripts are not edited or summarised to hide mistakes or rework.

**Traceability**

- Every AI-assisted commit includes a `Co-authored-by:` trailer at the end of the commit
  message.
- The developer exports complete, unedited session conversations to `prompts/` before
  submission. The assistant does not fabricate or reconstruct transcripts.
- This section is updated as the project progresses so it reflects actual usage.

---

## Repository layout

```
incubyte-event-ticket-booking/
├── backend/
│   ├── app/
│   │   ├── api/          # auth, events, bookings, health routes and dependencies
│   │   ├── core/         # settings, limits, security
│   │   ├── db/           # SQLAlchemy engine, session factory, base model
│   │   ├── models/       # User, Event, Booking
│   │   ├── schemas/      # Pydantic request/response models
│   │   ├── services/     # auth, event, and booking business rules
│   │   ├── cli/          # admin bootstrap command
│   │   └── main.py       # application factory and CORS
│   ├── migrations/       # Alembic migrations 0001–0003
│   ├── tests/
│   │   ├── unit/         # schema, security, and service rules
│   │   └── integration/  # real-PostgreSQL API and concurrency tests
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── pyproject.toml
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/          # Axios client and endpoint modules
│   │   ├── auth/         # auth context and route guard
│   │   ├── components/   # layout, cards, status messages, spinner
│   │   ├── pages/        # login, register, events, detail, bookings, admin
│   │   ├── test/         # Vitest setup and fixtures
│   │   ├── utils/        # date, price, and time helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
├── docs/                 # plan, architecture, setup, testing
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
- [Local setup](docs/SETUP.md) — native PostgreSQL, Python 3.12, and frontend commands
- [Testing](docs/TESTING.md) — actual commands and verified results from the final run
- [AI transcript policy](prompts/README.md) — what is stored and how it is exported

---

## Local setup and running

Full PostgreSQL setup and Windows troubleshooting live in [`docs/SETUP.md`](docs/SETUP.md). Quick-start commands for local development:

### 1. Backend (`FastAPI + PostgreSQL`)

```bat
cd /d C:\Users\varun57\incubyte-event-ticket-booking\backend
py -3.12 -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements-dev.txt
copy .env.example .env
```

Edit `backend/.env` with your PostgreSQL `DATABASE_URL`, `TEST_DATABASE_URL`, and a 32+ character `JWT_SECRET_KEY`, then run migrations, seed sample events, and start Uvicorn:

```bat
alembic upgrade head
python -m app.cli.seed_events
uvicorn app.main:create_app --factory --reload --host 127.0.0.1 --port 8000
```

Create an admin account once (optional for `/admin` access):

```bat
set "ADMIN_EMAIL=admin@example.com"
set "ADMIN_PASSWORD=REPLACE_WITH_STRONG_PASSWORD"
set "ADMIN_FULL_NAME=Assessment Admin"
python -m app.cli.create_admin
```

### 2. Frontend (`React + Vite + Tailwind CSS`)

```bat
cd /d C:\Users\varun57\incubyte-event-ticket-booking\frontend
copy .env.example .env
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open **<http://localhost:5173>** in your browser (API docs at **<http://127.0.0.1:8000/docs>**).

---

## Test report

Full command logs and details are recorded in [`docs/TESTING.md`](docs/TESTING.md).

| Check | Command | Verified Result |
| --- | --- | --- |
| Backend suite (unit + real PostgreSQL 19) | `.venv\Scripts\python.exe -m pytest` | **128 passed**, 1 non-blocking Starlette/`httpx` warning |
| Backend lint & formatting | `.venv\Scripts\python.exe -m ruff check .` & `ruff format --check .` | **All checks passed**, 53 files formatted |
| Frontend suite (Vitest + RTL) | `npm test` | **8 files, 38 tests passed** |
| Frontend production build | `npm run build` | **2,752 modules transformed**, built cleanly |

One non-blocking warning remains: Starlette reports that using `httpx` with
`starlette.testclient` is deprecated in favour of `httpx2`. No test is skipped, and none
uses SQLite or a mocked database. Frontend component tests mock the API modules at the
network boundary, while the backend integration suite uses real HTTP and PostgreSQL.

---

## Setup status

The complete application is runnable:

- `GET /health` — liveness check that does not touch the database
- `GET /health/db` — readiness check that executes `SELECT 1` against PostgreSQL
- `POST /api/auth/register` — creates a `USER` account and returns `409` for duplicate emails
- `POST /api/auth/login` — verifies the password and returns a 30-minute HS256 access token
- `GET /api/auth/me` — returns the authenticated user's account
- `get_current_user` — validates the bearer token and reloads the user and role from
  PostgreSQL on every request; `require_admin` rejects non-admins with `403`
- Alembic migrations create `users`, `events`, and `bookings`; the app never calls `create_all`
- A one-time `python -m app.cli.create_admin` command bootstraps an administrator from
  environment variables, and `python -m app.cli.seed_events` populates sample upcoming events
  idempotently for local development
- Event CRUD is admin-only; public listing and search return upcoming events ordered by
  start time with date/price filters and `limit`/`offset` pagination
- Booking locks the event row, snapshots the unit price and total, and refuses sold-out or
  already-started events without changing seats
- Cancellation is owner-only, restores seats exactly once, and returns `409` on a second
  attempt or after the event starts
- Event deletion returns `409` when any booking history exists, enforced in the service and
  by `ON DELETE RESTRICT`
- CORS allows the configured frontend origins from `CORS_ORIGINS`
- The React SPA covers login, registration, event discovery, booking, booking history,
  cancellation, and admin event/seat management

---

## Screenshots

### Events Landing & Live Countdown
![Events Landing Page](docs/screenshots/01-events-landing.png)

### Categories & Interactive Nearby Venue Map
![Categories and Nearby Venue Map](docs/screenshots/02-events-map-categories.png)

### Event Details, Interactive Booking Slots & Payment Options
![Event Detail Booking Slots and Payment Options](docs/screenshots/03-event-detail-booking.png)

### My Bookings & Digital Ticket Pass
![My Bookings and Digital Pass](docs/screenshots/04-my-bookings-pass.png)

No live cloud deployment was performed for this submission.
