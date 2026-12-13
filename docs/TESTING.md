# Testing and Verification

This document records the commands that were actually run and the results they produced.
Nothing here is projected or estimated.

---

## 1. Environment used

| Item | Value |
| --- | --- |
| Date | 2026-12-13 |
| Backend interpreter | Python 3.12 in `backend/.venv` |
| Database | PostgreSQL 19 on `localhost:5433` |
| Test database | `event_booking_test` |
| Migration head | `0003_create_bookings` |
| Node.js | 24.18.0 |
| npm | 11.16.0 |
| Frontend toolchain | Vite 8.4.2, Vitest 5.1.2, React 18.3.1, React Router 7.18.7 |

`backend/.env` provided `DATABASE_URL` and `TEST_DATABASE_URL`. The file is Git-ignored and
is not reproduced here.

---

## 2. Backend suite

Run from `backend`:

```bat
.venv\Scripts\python.exe -m pytest
```

Result:

```text
128 passed, 1 warning in 42.60s
```

Split by marker (unit vs integration):

```bat
.venv\Scripts\python.exe -m pytest -m "not integration"
.venv\Scripts\python.exe -m pytest -m integration
```

The single warning is non-blocking: FastAPI's `TestClient` reports that the installed
Starlette version prefers `httpx2` over `httpx`.

### 2.1 What the backend suite covers

- Settings validation, password hashing, JWT signing/decoding/expiry/tampering.
- Registration (including rejecting unexpected fields such as `role`), duplicate email
  rejection, login, token issuance, database role reload, admin bootstrap, and admin
  enforcement.
- Event schema validation, code normalization, duplicate codes, partial updates, not-found
  handling, upcoming-only listing, search matching, wildcard escaping, date/price filters,
  invalid range rejection, pagination, single-event reads, and admin event listing with
  booking metrics (`401`/`403`/`200`).
- Booking schema validation, price snapshots, seat decrement, past-event rejection,
  insufficient-seat rejection, and authentication requirements.
- A real two-thread race for the last seat: exactly one booking succeeds, the other receives
  an insufficient-seats error, and no negative seat count is persisted.
- Ownership `403`, double cancellation `409`, cancellation after start `409`, single seat
  restoration, booking history visibility, seat addition and overflow, and event deletion
  blocked by any booking history `409`.
- Alembic migration application against the real PostgreSQL test database, including
  columns, constraints, indexes, foreign keys, and the current revision.
- CORS preflight acceptance for the configured frontend origin and rejection of an
  unconfigured origin.

Integration tests apply the Alembic migration chain to `event_booking_test`. Each test runs
in a transaction that is rolled back. No in-memory database or mocked database is used.

### 2.2 Lint and format

```bat
.venv\Scripts\python.exe -m ruff check .
.venv\Scripts\python.exe -m ruff format --check .
```

Result:

```text
All checks passed!
53 files already formatted
```

---

## 3. Frontend suite

Run from `frontend`:

```bat
npm test
```

Result:

```text
Test Files  8 passed (8)
Tests       38 passed (38)
Duration    49.32s
```

Test files:

| File | Tests | Coverage |
| --- | --- | --- |
| `src/components/Layout.test.jsx` | 3 | Role-based navigation visibility (anonymous, `USER`, `ADMIN`) |
| `src/pages/LoginPage.test.jsx` | 5 | Client validation, role-aware redirect (`USER` vs `ADMIN`), password toggle, API error display |
| `src/pages/RegisterPage.test.jsx` | 4 | Password rules, mismatch validation, success redirect, API error |
| `src/auth/ProtectedRoute.test.jsx` | 3 | Anonymous redirect, admin-only blocking, authenticated access |
| `src/pages/EventsPage.test.jsx` | 5 | Rendering, empty state, API error, text/venue filtering, price-range validation |
| `src/pages/EventDetailPage.test.jsx` | 5 | Booking, quantity stepper controls, slot picker, payment method, ticket pass modal, sold-out & anonymous states |
| `src/pages/BookingsPage.test.jsx` | 7 | History, modal cancel confirm/dismiss, status filter tabs, digital ticket pass modal, empty state, cancel failure |
| `src/pages/AdminPage.test.jsx` | 6 | Real KPI metrics, create, edit prefill/save, custom & `+10` add seats, modal delete, delete conflict, search/status filter |

Frontend tests render the real React components with React Testing Library and mock the API
modules at the network boundary. They do not use a browser automation tool.

---

## 4. Production build

Run from `frontend`:

```bat
npm run build
```

Result:

```text
vite v8.4.2 building client environment for production...
✓ 2752 modules transformed.
dist/index.html                                 0.96 kB │ gzip:   0.52 kB
dist/assets/invite-illustration-JX1TnWia.jpg  453.85 kB
dist/assets/poster-tech-CW-etE-Q.jpg          600.20 kB
dist/assets/hero-concert-CrLz5pG0.jpg         616.01 kB
dist/assets/poster-arts-DSdrCgyz.jpg          659.09 kB
dist/assets/poster-music-Dtw9A-R8.jpg         702.75 kB
dist/assets/index-g1ZDeo-l.css                 41.49 kB │ gzip:   7.64 kB
dist/assets/index-CdYHYyyC.js                 511.87 kB │ gzip: 160.33 kB
✓ built in 6.96s
```

The build output directory `frontend/dist/` is Git-ignored.

---

## 5. Dependency audit

```bat
npm audit --audit-level=low
```

Result:

```text
found 0 vulnerabilities
```

The initial Vite 5 / Vitest 2 / React Router 6 dependency set reported 8 advisories. The
project was upgraded to Vite 8.4.2, Vitest 5.1.2, and React Router 7.18.7; the suites and
build were rerun successfully before this result was recorded.

---

## 6. Live API smoke test

A one-off Python script used the real running application and real PostgreSQL:

1. Alembic was upgraded to `0003_create_bookings` on the development database.
2. Uvicorn was started with `app.main:create_app --factory` on `127.0.0.1:8000`.
3. A temporary admin and customer were created, used, and deleted in a `finally` block.
4. All calls went over HTTP to the running server.

Result:

```text
PASS health/db [200]
PASS register rejects role=ADMIN [422]
PASS admin login [200]
PASS create event [201]
PASS register customer [201]
PASS customer login [200]
PASS user blocked from /api/events/admin [403]
PASS search by venue [200]
PASS book tickets [201]
PASS admin metrics report 2 sold / 200.00 [200]
PASS cancel booking [200]
PASS booking history blocks deletion [409]
12/12 live smoke checks passed
```

The temporary admin, customer, event, and booking were removed after the run.

CORS was also checked against the running server:

```text
CORS_STATUS 200
ALLOW_ORIGIN http://localhost:5173
```

---

## 7. Frontend dev server check

Run from `frontend`:

```bat
npm run dev -- --host 127.0.0.1 --port 5173
```

Results:

```text
VITE_STATUS 200
ROOT_MOUNT_PRESENT
MAIN_MODULE_STATUS 200
MODULE_TRANSFORMED
```

This confirms the Vite dev server serves the application shell and transforms the entry
module. It is not a browser-driven end-to-end test and does not claim to be one.

---

## 8. Known gaps

- No screenshots were captured.
- No deployment was performed.
- No browser automation (for example Playwright) was used.
- The Starlette/`httpx` deprecation warning remains.
- The live smoke test covered the main API paths but was not a substitute for the full
  integration suite.

These gaps are listed rather than concealed. The documented passing results came from the
commands above.
