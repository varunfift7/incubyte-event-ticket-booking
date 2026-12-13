import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { cancelBooking, getMyBookings } from "../api/bookings";
import { bookingFixture, eventFixture, futureIso, renderWithAuth } from "../test/helpers";
import BookingsPage from "./BookingsPage";

vi.mock("../api/bookings", () => ({
  getMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
}));

const user = { id: 1, full_name: "Customer", email: "c@example.com", role: "USER" };

describe("BookingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the current user's bookings", async () => {
    getMyBookings.mockResolvedValue([bookingFixture()]);

    renderWithAuth(<BookingsPage />, { user });

    expect(await screen.findByText("Summer Night")).toBeInTheDocument();
    expect(screen.getAllByText("Confirmed").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("cancels a booking after modal confirmation and updates its status", async () => {
    const userEventApi = userEvent.setup();
    getMyBookings.mockResolvedValue([bookingFixture()]);
    cancelBooking.mockResolvedValue(
      bookingFixture({ status: "CANCELLED", cancelled_at: futureIso(-1) }),
    );

    renderWithAuth(<BookingsPage />, { user });
    await screen.findByText("Summer Night");

    await userEventApi.click(screen.getByRole("button", { name: "Cancel booking" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEventApi.click(screen.getByRole("button", { name: "Confirm cancellation" }));

    await waitFor(() => expect(cancelBooking).toHaveBeenCalledWith(42));
    expect(await screen.findByText("Booking #42 was cancelled.")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel booking" }),
    ).not.toBeInTheDocument();
  });

  it("does not cancel when the user dismisses the confirmation modal", async () => {
    const userEventApi = userEvent.setup();
    getMyBookings.mockResolvedValue([bookingFixture()]);

    renderWithAuth(<BookingsPage />, { user });
    await screen.findByText("Summer Night");

    await userEventApi.click(screen.getByRole("button", { name: "Cancel booking" }));
    await userEventApi.click(screen.getByRole("button", { name: "Keep booking" }));

    expect(cancelBooking).not.toHaveBeenCalled();
  });

  it("filters bookings by status tab", async () => {
    const userEventApi = userEvent.setup();
    getMyBookings.mockResolvedValue([
      bookingFixture({ id: 1, event: eventFixture({ id: 1, name: "Active Show" }) }),
      bookingFixture({
        id: 2,
        status: "CANCELLED",
        cancelled_at: futureIso(-1),
        event: eventFixture({ id: 2, name: "Cancelled Show" }),
      }),
    ]);

    renderWithAuth(<BookingsPage />, { user });
    await screen.findByText("Active Show");
    expect(screen.getByText("Cancelled Show")).toBeInTheDocument();

    await userEventApi.click(screen.getByRole("tab", { name: /Cancelled/ }));
    expect(screen.queryByText("Active Show")).not.toBeInTheDocument();
    expect(screen.getByText("Cancelled Show")).toBeInTheDocument();
  });

  it("opens a digital ticket pass modal for confirmed bookings", async () => {
    const userEventApi = userEvent.setup();
    getMyBookings.mockResolvedValue([bookingFixture()]);

    renderWithAuth(<BookingsPage />, { user });
    await screen.findByText("Summer Night");

    await userEventApi.click(screen.getByRole("button", { name: "View ticket pass" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("#EVT-00042");
  });

  it("shows an empty state when the user has no bookings", async () => {
    getMyBookings.mockResolvedValue([]);

    renderWithAuth(<BookingsPage />, { user });

    expect(await screen.findByText(/You have no bookings yet/)).toBeInTheDocument();
  });

  it("surfaces cancellation failures", async () => {
    const userEventApi = userEvent.setup();
    getMyBookings.mockResolvedValue([bookingFixture()]);
    cancelBooking.mockRejectedValue({
      response: { status: 409, data: { detail: "Event has already started" } },
    });

    renderWithAuth(<BookingsPage />, { user });
    await screen.findByText("Summer Night");

    await userEventApi.click(screen.getByRole("button", { name: "Cancel booking" }));
    await userEventApi.click(screen.getByRole("button", { name: "Confirm cancellation" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Event has already started");
  });
});
