# Local Setup — Native PostgreSQL and Python 3.12 (Windows CMD)

This document records the **manual** prerequisites and exact Windows `cmd.exe` commands for
running the backend. The assessment requires persistent PostgreSQL storage, so a native
Windows installation is used. SQLite and in-memory databases are not supported substitutes.

> **No system software was installed or reconfigured by the AI assistant.**
> The commands below are for the developer to run and verify.

---

## 1. What is already on this machine

Detected during Phase 1 (not modified):

| Item | Observation |
| --- | --- |
| PostgreSQL 17 service | Running on port **5432** (`postgresql-x64-17`) |
| PostgreSQL 19 service | Running on port **5433** (`postgresql-x64-19`) |
| `psql` | Not on `PATH`; the 19 client exists at `C:\Program Files\PostgreSQL\19\bin\psql.exe` |
| Python 3.12 | Available through the `py -3.12` launcher |
| Python 3.14 | Machine default; **not** used for this project |
| Project virtualenv | `backend\.venv` using Python 3.12 |

The project works with PostgreSQL 16 or newer. The examples use **PostgreSQL 19 on port
5433**, the instance reserved for this project. If you deliberately target the 5432
instance instead, substitute 5432 consistently in every connection URL.

You need the `postgres` superuser password chosen when that PostgreSQL instance was
installed. It is not stored in this repository and must not be committed.

---

## 2. Open a CMD session and expose `psql`

```bat
cd /d C:\Users\varun57\incubyte-event-ticket-booking
set "PATH=%PATH%;C:\Program Files\PostgreSQL\19\bin"
psql --version
```

Expected output: `psql (PostgreSQL) 19.x` (a newer client can connect to an older server).

To make this permanent, add the same `bin` directory to the user `Path` variable through
*System Properties → Environment Variables*, then open a new CMD window.

Check the services with:

```bat
sc query postgresql-x64-17
sc query postgresql-x64-19
```

---

## 3. Create the application role and databases

Connect as the PostgreSQL superuser (you will be prompted for its password):

```bat
psql -U postgres -h 127.0.0.1 -p 5433 -d postgres
```

Run the following SQL. Replace `REPLACE_WITH_A_STRONG_LOCAL_PASSWORD` with a strong local
password that you keep out of Git:

```sql
CREATE ROLE event_booking_app
    LOGIN
    PASSWORD 'REPLACE_WITH_A_STRONG_LOCAL_PASSWORD';

CREATE DATABASE event_booking
    OWNER event_booking_app;

CREATE DATABASE event_booking_test
    OWNER event_booking_app;
```

If the role or databases already exist, skip their creation. Check with:

```sql
SELECT rolname FROM pg_roles WHERE rolname = 'event_booking_app';
SELECT datname FROM pg_database
WHERE datname IN ('event_booking', 'event_booking_test');
```

Exit with `\q`.

### 3.1 Verify both databases

```bat
psql -U event_booking_app -h 127.0.0.1 -p 5433 -d event_booking -c "SELECT current_user, current_database();"
psql -U event_booking_app -h 127.0.0.1 -p 5433 -d event_booking_test -c "SELECT current_user, current_database();"
```

Both should report `event_booking_app` and the matching database name.

### 3.2 Why two databases

- `event_booking` is the development database. Migrations and manual checks use it.
- `event_booking_test` is reserved for pytest. Tests must never point at the development
  database.
- Alembic applies the `users`, `events`, and `bookings` migrations to the test database
  before the integration tests run. Schema changes are never applied with `create_all`.

---

## 4. Configure the backend environment

All backend commands run from the `backend` directory:

```bat
cd /d C:\Users\varun57\incubyte-event-ticket-booking\backend

py -3.12 -m venv .venv
.venv\Scripts\activate.bat

python --version
rem Expected: Python 3.12.x

python -m pip install --upgrade pip
pip install -r requirements-dev.txt
```

Create the local environment file:

```bat
copy .env.example .env
notepad .env
```

Set values similar to:

```dotenv
APP_ENV=development
DATABASE_URL=postgresql+psycopg://event_booking_app:YOUR_PASSWORD@127.0.0.1:5433/event_booking
TEST_DATABASE_URL=postgresql+psycopg://event_booking_app:YOUR_PASSWORD@127.0.0.1:5433/event_booking_test
JWT_SECRET_KEY=PASTE_A_RANDOM_SECRET_OF_AT_LEAST_32_CHARACTERS
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Rules:

- The driver prefix must be **`postgresql+psycopg`**. A bare `postgresql://` URL is rejected
  because it would require the uninstalled Psycopg 2 driver.
- URL-encode special characters in the password, or use a local development password
  without characters that need encoding.
- Generate `JWT_SECRET_KEY` locally, for example:
  `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Use at least 32
  characters and keep it out of Git. Changing it invalidates all existing tokens.
- `.env` is ignored by Git. Commit only `.env.example` with placeholders.
- Never reuse the `postgres` superuser credentials for the application.
- Settings are validated at startup. Missing or invalid values produce a clear
  `ConfigurationError` that lists the offending field names and never prints the values.

---

## 5. Migrate and run the backend

### 5.1 Apply database migrations

With the virtualenv active, from `backend`:

```bat
alembic upgrade head
alembic current
```

`alembic current` should report revision `0003_create_bookings`. The development database is
not modified automatically when the app starts; run migrations explicitly after pulling
schema changes. The test fixture applies the same migrations to `event_booking_test`.

To inspect or roll back the migration chain during development only:

```bat
alembic downgrade base
alembic upgrade head
```

`downgrade base` drops the `bookings`, `events`, and `users` tables plus the enum types.
Never run it against data you need to keep.

### 5.2 Start the server

With the virtualenv active, from `backend`:

```bat
uvicorn app.main:create_app --factory --reload --host 127.0.0.1 --port 8000
```

The `--factory` flag is required because the application is created by `create_app()`, which
keeps configuration injectable for tests instead of relying on import-time globals.

### 5.3 Create the first admin (one-time)

Registration always creates a `USER`. The administrator is bootstrapped once from environment
variables; no admin password is hardcoded or committed.

In the same CMD session, set the values and run the command:

```bat
set "ADMIN_EMAIL=admin@example.com"
set "ADMIN_PASSWORD=REPLACE_WITH_A_STRONG_PASSWORD"
set "ADMIN_FULL_NAME=Assessment Admin"

python -m app.cli.create_admin

set "ADMIN_EMAIL="
set "ADMIN_PASSWORD="
set "ADMIN_FULL_NAME="
```

The command validates the input with the same rules as registration, hashes the password,
creates one `ADMIN` account, and refuses a duplicate email. It prints the created email but
never the password or hash. Prefer entering these values in a temporary shell rather than
saving them in `backend\.env`.

### 5.4 Exercise registration and login

```bat
curl.exe -i -X POST http://127.0.0.1:8000/api/auth/register ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"alice@example.com\",\"password\":\"CorrectHorseBatteryStaple1\",\"full_name\":\"Alice Example\"}"

curl.exe -i -X POST http://127.0.0.1:8000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"alice@example.com\",\"password\":\"CorrectHorseBatteryStaple1\"}"
```

Expected results:

| Request | Success | Failure |
| --- | --- | --- |
| Register | `201` with `id`, `email`, `full_name`, `role`, `created_at`; no password fields | `409` duplicate email, `422` invalid email/password/full name |
| Login | `200` with `access_token`, `token_type: "bearer"`, `expires_in: 1800` | `401 {"detail":"Invalid email or password"}` |

Use the token on protected endpoints with
`-H "Authorization: Bearer <access_token>"`. Tokens expire after 30 minutes; there is no
refresh token, so logging in again is required.

### 5.5 Exercise event management

Event creation, update, and deletion require an admin token. Listing and search are public.
Use a future UTC timestamp for `starts_at`; blank fields, negative values, past timestamps,
and naive timestamps are rejected with `422`.

```bat
rem Admin only
curl.exe -i -X POST http://127.0.0.1:8000/api/events ^
  -H "Content-Type: application/json" ^
  -H "Authorization: Bearer <admin_access_token>" ^
  -d "{\"code\":\"evt-100\",\"name\":\"Summer Music Night\",\"venue\":\"City Hall\",\"category\":\"Music\",\"starts_at\":\"2030-07-01T18:00:00Z\",\"ticket_price\":\"150.00\",\"available_seats\":100}"

rem Public upcoming list, ordered by start time
curl.exe -i http://127.0.0.1:8000/api/events

rem Public search: q matches code, name, venue, or category
curl.exe -i "http://127.0.0.1:8000/api/events/search?q=music&category=music"

rem Admin only; the event id comes from the create response
curl.exe -i -X PUT http://127.0.0.1:8000/api/events/<event_id> ^
  -H "Content-Type: application/json" ^
  -H "Authorization: Bearer <admin_access_token>" ^
  -d "{\"ticket_price\":\"125.00\",\"available_seats\":80}"

rem Admin only; returns 204 with an empty body
curl.exe -i -X DELETE http://127.0.0.1:8000/api/events/<event_id> ^
  -H "Authorization: Bearer <admin_access_token>"
```

`code` is normalized to uppercase and must be unique; duplicates return `409`. Event
deletion returns `409` when any booking history references the event, whether the booking is
confirmed or cancelled.

Booking, cancellation, and seat addition use the same tokens:

```bat
rem Customer only; the booker is taken from the token
curl.exe -i -X POST http://127.0.0.1:8000/api/events/<event_id>/book ^
  -H "Content-Type: application/json" ^
  -H "Authorization: Bearer <customer_access_token>" ^
  -d "{\"tickets\":2}"

rem Customer only; returns every booking owned by the caller, newest first
curl.exe -i http://127.0.0.1:8000/api/bookings/me ^
  -H "Authorization: Bearer <customer_access_token>"

rem Customer only; restores seats exactly once
curl.exe -i -X POST http://127.0.0.1:8000/api/bookings/<booking_id>/cancel ^
  -H "Authorization: Bearer <customer_access_token>"

rem Admin only; increases the available seat count
curl.exe -i -X POST http://127.0.0.1:8000/api/events/<event_id>/add-seats ^
  -H "Content-Type: application/json" ^
  -H "Authorization: Bearer <admin_access_token>" ^
  -d "{\"seats\":5}"
```

Expected booking failures: `404` for a missing event, `409` when the event has started,
`409` when seats are insufficient, and `422` for a ticket count that is not a positive whole
number. Cancelling another user's booking returns `403`; cancelling twice or after the event
starts returns `409`. Event listing and search accept `limit` (1–100) and `offset`, plus
`date_from`, `date_to`, `min_price`, and `max_price` on search.

Verify the health endpoints in a second CMD window:

```bat
curl.exe http://127.0.0.1:8000/health
rem {"status":"ok"}

curl.exe -i http://127.0.0.1:8000/health/db
rem HTTP/1.1 200 OK ... {"database":"ok"}  when PostgreSQL is reachable
rem HTTP/1.1 503 ... {"detail":"Database connection failed"} otherwise
```

Interactive API documentation is available at <http://127.0.0.1:8000/docs>.

Endpoint responsibilities:

| Endpoint | Checks | Expected when healthy | Expected when PostgreSQL is down |
| --- | --- | --- | --- |
| `GET /health` | Process liveness only | `200 {"status":"ok"}` | Still `200` |
| `GET /health/db` | `SELECT 1` through SQLAlchemy | `200 {"database":"ok"}` | `503 {"detail":"Database connection failed"}` |

The failure response is deliberately generic so connection details and credentials are not
leaked to clients.

---

## 6. Run the tests

All commands run from `backend` with the virtualenv active.

```bat
rem Unit tests only: no PostgreSQL server required
pytest -m "not integration"

rem Everything; integration tests skip cleanly when TEST_DATABASE_URL is absent
pytest

rem PostgreSQL integration tests only
pytest -m integration

rem Authentication and admin bootstrap tests specifically
pytest tests/integration/test_auth_postgres.py tests/integration/test_admin_bootstrap.py

rem Event schema, service, and PostgreSQL integration tests
pytest tests/unit/test_event_schemas.py tests/unit/test_event_service.py tests/integration/test_events_postgres.py

rem Booking schemas, lifecycle, concurrency, cancellation, and inventory tests
pytest tests/unit/test_booking_schemas.py tests/integration/test_bookings_postgres.py
```

Expected result at the time of writing: **125 passed**, 1 non-blocking Starlette/`httpx`
deprecation warning. The split is 63 non-integration tests and 62 integration tests.

Integration behaviour:

- The session fixture runs `alembic upgrade head` against `TEST_DATABASE_URL`, so the
  `users`, `events`, and `bookings` migrations are exercised on a real PostgreSQL database.
- If `TEST_DATABASE_URL` is neither in the environment nor in `backend\.env`, the
  PostgreSQL tests are **skipped** with a clear reason.
- If `TEST_DATABASE_URL` is set but PostgreSQL is unreachable, the tests **fail** rather
  than skip, so a broken database is visible.
- Each test runs inside a transaction that is rolled back, so tests do not depend on each
  other and the test database is left clean.
- The tests execute real SQL through Psycopg 3. They are never replaced with SQLite or
  mocks.
- The last-seat concurrency test uses two real database sessions and threads.

To override the URL for the current CMD session:

```bat
set "TEST_DATABASE_URL=postgresql+psycopg://event_booking_app:YOUR_PASSWORD@127.0.0.1:5433/event_booking_test"
pytest -m integration
```

Linting and formatting:

```bat
ruff check app tests migrations
ruff format --check app tests migrations
```

---

## 7. Run the frontend

The frontend is a Vite React application in `frontend/`. Node.js 24 is installed on this
machine; Vite 8 requires a modern Node release.

```bat
cd /d C:\Users\varun57\incubyte-event-ticket-booking\frontend
copy .env.example .env
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open <http://127.0.0.1:5173>. The default `VITE_API_BASE_URL` points at
<http://127.0.0.1:8000>, so start the backend first. The backend must allow the frontend
origin; the default `CORS_ORIGINS` in `backend\.env.example` includes
`http://localhost:5173` and `http://127.0.0.1:5173`. Add another origin to the
comma-separated list if you use a different host or port.

Frontend checks:

```bat
npm test
npm run build
npm audit --audit-level=low
```

Expected result at the time of writing: **26 tests passed** across 7 files, a successful
production build, and **0 vulnerabilities**. The live API smoke test is documented in
[`TESTING.md`](TESTING.md).

An administrator account is required for `/admin`. Bootstrap one once from `backend` as
described in section 5.3, then log in through the normal login page.

---

## 8. Configuration errors

Startup fails fast when configuration is missing or wrong. Expected message shape:

```
Invalid or missing application configuration: DATABASE_URL, JWT_SECRET_KEY. Check
backend/.env against backend/.env.example. DATABASE_URL must be a PostgreSQL URL using
the Psycopg 3 driver, for example
postgresql+psycopg://user:password@localhost:5432/event_booking. JWT_SECRET_KEY must be
at least 32 characters.
```

The error lists only field names and a safe example. It does not echo the supplied URL,
JWT secret, or password. `JWT_SECRET_KEY` is stored as a `SecretStr`, so it is also redacted
from settings representations and logs.

---

## 9. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `psql` is not recognised | `bin` directory not on `PATH` | Run `set "PATH=%PATH%;C:\Program Files\PostgreSQL\19\bin"` in the current CMD window |
| `password authentication failed` | Wrong role password or different server/port | Confirm the port and reset the role password as the superuser |
| `could not connect to server` | Service stopped or wrong port | `sc query postgresql-x64-19`; confirm 5433 vs 5432 |
| `DATABASE_URL must be a PostgreSQL URL...` | Wrong scheme, host, or database | Use `postgresql+psycopg://user:password@host:port/database` |
| `JWT_SECRET_KEY must be at least 32 characters` | Missing or short signing secret | Generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `alembic` cannot find the database | `DATABASE_URL` missing from `backend\.env` | Run Alembic from `backend` with a valid `.env`, or pass `-x`/environment overrides consistently |
| `alembic current` reports nothing | Migration not applied | Run `alembic upgrade head` |
| `python --version` shows 3.14 | Wrong interpreter or venv not activated | Recreate with `py -3.12 -m venv .venv` and run `.venv\Scripts\activate.bat` |
| Integration tests skipped | `TEST_DATABASE_URL` not configured | Add it to `backend\.env` or set it in the CMD session |
| Integration tests fail to connect | URL set but server unreachable | Start PostgreSQL and verify credentials; the failure is intentional |
| Admin bootstrap reports missing variables | `ADMIN_*` values not set in the CMD session | Set all three variables; they are read from the process environment, not from `.env` |
| Frontend shows network errors | Backend not running or origin not allowed | Start Uvicorn on port 8000 and add the frontend origin to `CORS_ORIGINS` |
| `npm run dev` cannot bind port 5173 | Another process is using the port | Stop it or pass `--port 5174` and add that origin to `CORS_ORIGINS` |
| Login succeeds but protected pages redirect to login | Token expired or storage cleared | Log in again; tokens last 30 minutes |

---

## 10. Verification checklist

- [ ] `psql --version` works in the CMD session
- [ ] `event_booking_app` can connect to `event_booking`
- [ ] `event_booking_app` can connect to `event_booking_test`
- [ ] `python --version` inside `backend\.venv` reports 3.12.x
- [ ] `backend\.env` exists with both database URLs and `JWT_SECRET_KEY`, and is **not**
      tracked by Git
- [ ] `alembic upgrade head` reports revision `0003_create_bookings`
- [ ] `pytest -m "not integration"` is green
- [ ] `pytest -m integration` is green against the real test database
- [ ] Registration returns `201` without password fields; a duplicate returns `409`
- [ ] Login returns a token; a wrong password returns `401`
- [ ] A normal user receives `403` from an admin-only dependency
- [ ] The one-time admin bootstrap creates exactly one `ADMIN` account
- [ ] An admin can create/update events, add seats, and delete events without bookings; a
      normal user receives `403`
- [ ] The event list excludes past events and search matches text, date, and price filters
- [ ] A customer can book, list, and cancel a booking; seats are restored exactly once
- [ ] Cancelling another user's booking returns `403`
- [ ] Deleting an event with booking history returns `409`
- [ ] `npm test` is green in `frontend`
- [ ] `npm run build` succeeds in `frontend`
- [ ] The frontend login and event pages load from the Vite dev server
- [ ] `GET /health` and `GET /health/db` behave as described above
