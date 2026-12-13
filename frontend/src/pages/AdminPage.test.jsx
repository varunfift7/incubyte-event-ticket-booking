import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  addSeats,
  createEvent,
  deleteEvent,
  listEvents,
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
  listEvents: vi.fn(),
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
    listEvents.mockResolvedValue([eventFixture()]);
  });

  it("creates an event with the values from the form", async () => {
    const user = userEvent.setup();
    createEvent.mockResolvedValue(eventFixture({ id: 2, name: "New Event" }));

    renderWithAuth(<AdminPage />, { user: admin });
    await screen.findByText("Summer Night");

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

  it("adds seats to an event and refreshes the row", async () => {
    const user = userEvent.setup();
    addSeats.mockResolvedValue(eventFixture({ available_seats: 13 }));

    renderWithAuth(<AdminPage />, { user: admin });
    await screen.findByText("Summer Night");

    const seatsInput = screen.getByLabelText("Seats to add for Summer Night");
    await user.clear(seatsInput);
    await user.type(seatsInput, "3");
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => expect(addSeats).toHaveBeenCalledWith(1, 3));
    expect(await screen.findByText("13")).toBeInTheDocument();
  });

  it("deletes an event after confirmation", async () => {
    const user = userEvent.setup();
    deleteEvent.mockResolvedValue(undefined);
    vi.spyOn(window, "confirm").mockReturnValue(true);

    renderWithAuth(<AdminPage />, { user: admin });
    await screen.findByText("Summer Night");

    await user.click(screen.getByRole("button", { name: "Delete" }));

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
    vi.spyOn(window, "confirm").mockReturnValue(true);

    renderWithAuth(<AdminPage />, { user: admin });
    await screen.findByText("Summer Night");

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Event has bookings and cannot be deleted",
    );
  });
});
