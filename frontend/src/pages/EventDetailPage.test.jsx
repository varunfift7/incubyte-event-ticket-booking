import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { bookTickets } from "../api/bookings";
import { getEvent } from "../api/events";
import { bookingFixture, eventFixture, renderWithAuth } from "../test/helpers";
import EventDetailPage from "./EventDetailPage";

vi.mock("../api/events", () => ({
  getEvent: vi.fn(),
}));

vi.mock("../api/bookings", () => ({
  bookTickets: vi.fn(),
}));

const user = { id: 1, full_name: "Customer", email: "c@example.com", role: "USER" };

function detailRoutes() {
  return (
    <Routes>
      <Route path="/events/:eventId" element={<EventDetailPage />} />
      <Route path="/bookings" element={<p>My bookings page</p>} />
      <Route path="/login" element={<p>Login page</p>} />
    </Routes>
  );
}

describe("EventDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows event details and books the requested quantity", async () => {
    const userEventApi = userEvent.setup();
    getEvent.mockResolvedValue(eventFixture());
    bookTickets.mockResolvedValue(
      bookingFixture({
        ticket_count: 2,
        total_price: "300.00",
        event: eventFixture({ available_seats: 8 }),
      }),
    );

    renderWithAuth(detailRoutes(), { initialEntries: ["/events/1"], user });

    expect(await screen.findByRole("heading", { name: "Summer Night" })).toBeInTheDocument();
    const quantity = screen.getByLabelText("Number of tickets");
    await userEventApi.clear(quantity);
    await userEventApi.type(quantity, "2");
    await userEventApi.click(screen.getByRole("button", { name: "Confirm booking" }));

    await waitFor(() => expect(bookTickets).toHaveBeenCalledWith(1, 2));
    expect(await screen.findByText(/Booking confirmed \(#42\)/)).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
  });

  it("supports stepper buttons to adjust ticket quantity", async () => {
    const userEventApi = userEvent.setup();
    getEvent.mockResolvedValue(eventFixture({ available_seats: 5 }));

    renderWithAuth(detailRoutes(), { initialEntries: ["/events/1"], user });
    await screen.findByRole("heading", { name: "Summer Night" });

    const quantity = screen.getByLabelText("Number of tickets");
    expect(quantity).toHaveValue(1);

    await userEventApi.click(screen.getByRole("button", { name: "Increase tickets" }));
    expect(quantity).toHaveValue(2);

    await userEventApi.click(screen.getByRole("button", { name: "Decrease tickets" }));
    expect(quantity).toHaveValue(1);
  });

  it("lets users pick booking slots, select a payment method, and open their ticket pass", async () => {
    const userEventApi = userEvent.setup();
    getEvent.mockResolvedValue(eventFixture({ available_seats: 6 }));
    bookTickets.mockResolvedValue(
      bookingFixture({
        ticket_count: 2,
        total_price: "300.00",
        event: eventFixture({ available_seats: 4 }),
      }),
    );

    renderWithAuth(detailRoutes(), { initialEntries: ["/events/1"], user });
    await screen.findByRole("heading", { name: "Summer Night" });

    await userEventApi.click(screen.getByRole("button", { name: "Seat slot A2" }));
    expect(screen.getByLabelText("Number of tickets")).toHaveValue(2);

    await userEventApi.click(screen.getByRole("radio", { name: /UPI \/ Instant Pay/i }));
    await userEventApi.click(screen.getByRole("button", { name: "Confirm booking" }));

    await waitFor(() => expect(bookTickets).toHaveBeenCalledWith(1, 2));
    await userEventApi.click(screen.getByRole("button", { name: "Open Digital Ticket Pass" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("#EVT-00042");
    expect(screen.getByRole("dialog")).toHaveTextContent("UPI / Instant Pay");
  });

  it("disables booking when the event is sold out", async () => {
    getEvent.mockResolvedValue(eventFixture({ available_seats: 0 }));

    renderWithAuth(detailRoutes(), { initialEntries: ["/events/1"], user });

    expect(await screen.findByText(/This event is sold out/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm booking" })).not.toBeInTheDocument();
  });

  it("asks anonymous visitors to log in before booking", async () => {
    getEvent.mockResolvedValue(eventFixture());

    renderWithAuth(detailRoutes(), { initialEntries: ["/events/1"] });

    expect(await screen.findByText(/to book tickets for this event/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Log in" }).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole("button", { name: "Confirm booking" })).not.toBeInTheDocument();
  });
});
