import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  addSeats,
  createEvent,
  deleteEvent,
  listAdminEvents,
  updateEvent,
} from "../api/events";
import {
  eventFixture,
  futureIso,
  renderWithAuth,
} from "../test/helpers";
import { toDateTimeLocal } from "../utils/format";
import AdminPage from "./AdminPage";

vi.mock("../api/events", () => ({
  listAdminEvents: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  addSeats: vi.fn(),
}));

const admin = {
  id: 9,
  full_name: "Admin User",
  email: "admin@example.com",
  role: "ADMIN",
};

async function fillForm(user, overrides = {}) {
  const values = {
    "Event code": "NEW-1",
    "Event name": "New Event",
    Venue: "Grand Hall",
    Category: "Conference",
    "Ticket price": "25.00",
    "Available seats": "20",
    ...overrides,
  };

  for (const [label, value] of Object.entries(values)) {
    const input = screen.getByLabelText(label);
    await user.clear(input);
    await user.type(input, value);
  }

  fireEvent.change(screen.getByLabelText("Starts at"), {
    target: { value: toDateTimeLocal(futureIso(10)) },
  });
}

describe("AdminPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listAdminEvents.mockResolvedValue([
      eventFixture({
        confirmed_bookings_count: 2,
        total_bookings_count: 2,
        tickets_sold: 4,
        revenue: "600.00",
      }),
    ]);
  });

  it("displays real KPI metrics and creates an event with form values", async () => {
    const user = userEvent.setup();
    createEvent.mockResolvedValue(eventFixture({ id: 2, name: "New Event" }));

    renderWithAuth(<AdminPage />, { user: admin });
    expect(await screen.findByText("Summer Night")).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByText("₹600.00")).toBeInTheDocument();
    expect(within(table).getByText("4 sold")).toBeInTheDocument();

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() =>
      expect(createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          code: "NEW-1",
          name: "New Event",
          venue: "Grand Hall",
          category: "Conference",
          ticket_price: 25,
          available_seats: 20,
        }),
      ),
    );
    expect(await screen.findByText(/Event "New Event" created/)).toBeInTheDocument();
  });

  it("prefills the form when editing and saves changes", async () => {
    const user = userEvent.setup();
    updateEvent.mockResolvedValue(eventFixture({ name: "Updated Event" }));

    renderWithAuth(<AdminPage />, { user: admin });
    await screen.findByText("Summer Night");

    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Event code")).toHaveValue("EVT-1");

    const nameInput = screen.getByLabelText("Event name");
    await user.clear(nameInput);
    await user.type(nameInput, "Updated Event");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(updateEvent).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ name: "Updated Event" }),
      ),
    );
    expect(await screen.findByText(/Event "Updated Event" updated/)).toBeInTheDocument();
  });

  it("adds seats to an event via custom input and quick +10 button", async () => {
    const user = userEvent.setup();
    addSeats.mockResolvedValueOnce(eventFixture({ available_seats: 13 }));
    addSeats.mockResolvedValueOnce(eventFixture({ available_seats: 23 }));

    renderWithAuth(<AdminPage />, { user: admin });
    await screen.findByText("Summer Night");

    const seatsInput = screen.getByLabelText("Seats to add for Summer Night");
    await user.clear(seatsInput);
    await user.type(seatsInput, "3");
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => expect(addSeats).toHaveBeenCalledWith(1, 3));
    const table = screen.getByRole("table");
    expect(await within(table).findByText("13")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add 10 seats to Summer Night" }));
    await waitFor(() => expect(addSeats).toHaveBeenCalledWith(1, 10));
    expect(await within(table).findByText("23")).toBeInTheDocument();
  });

  it("deletes an event after modal confirmation", async () => {
    const user = userEvent.setup();
    deleteEvent.mockResolvedValue(undefined);

    renderWithAuth(<AdminPage />, { user: admin });
    await screen.findByText("Summer Night");

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirm delete" }));

    await waitFor(() => expect(deleteEvent).toHaveBeenCalledWith(1));
    expect(await screen.findByText(/event "Summer Night" deleted/i)).toBeInTheDocument();
  });

  it("shows the booking-history conflict when deletion is rejected", async () => {
    const user = userEvent.setup();
    deleteEvent.mockRejectedValue({
      response: {
        status: 409,
        data: { detail: "Event has bookings and cannot be deleted" },
      },
    });

    renderWithAuth(<AdminPage />, { user: admin });
    await screen.findByText("Summer Night");

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Confirm delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Event has bookings and cannot be deleted",
    );
  });

  it("filters events by search query and past/upcoming status", async () => {
    const user = userEvent.setup();
    listAdminEvents.mockResolvedValue([
      eventFixture({ id: 1, name: "Future Jazz", starts_at: futureIso(5) }),
      eventFixture({ id: 2, code: "OLD-1", name: "Past Expo", starts_at: futureIso(-5) }),
    ]);

    renderWithAuth(<AdminPage />, { user: admin });
    expect(await screen.findByText("Future Jazz")).toBeInTheDocument();
    expect(screen.getByText("Past Expo")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Past" }));
    expect(screen.queryByText("Future Jazz")).not.toBeInTheDocument();
    expect(screen.getByText("Past Expo")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All" }));
    await user.type(screen.getByLabelText("Filter admin events"), "jazz");
    expect(screen.getByText("Future Jazz")).toBeInTheDocument();
    expect(screen.queryByText("Past Expo")).not.toBeInTheDocument();
  });
});
