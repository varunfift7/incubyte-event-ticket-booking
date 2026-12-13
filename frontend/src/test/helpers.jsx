import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

import { AuthContext } from "../auth/AuthContext";

export function renderWithAuth(
  ui,
  { user = null, initialEntries = ["/"], value = {} } = {},
) {
  const authValue = {
    user,
    token: user ? "test-token" : null,
    initializing: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...value,
  };

  const result = render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthContext.Provider value={authValue}>{ui}</AuthContext.Provider>
    </MemoryRouter>,
  );

  return { ...result, authValue };
}

export const futureIso = (days = 7) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

export function eventFixture(overrides = {}) {
  return {
    id: 1,
    code: "EVT-1",
    name: "Summer Night",
    venue: "City Hall",
    category: "Music",
    starts_at: futureIso(),
    ticket_price: "150.00",
    available_seats: 10,
    created_at: futureIso(-1),
    updated_at: futureIso(-1),
    ...overrides,
  };
}

export function bookingFixture(overrides = {}) {
  return {
    id: 42,
    event_id: 1,
    ticket_count: 2,
    unit_price: "150.00",
    total_price: "300.00",
    status: "CONFIRMED",
    booked_at: futureIso(-1),
    cancelled_at: null,
    event: eventFixture(),
    ...overrides,
  };
}
