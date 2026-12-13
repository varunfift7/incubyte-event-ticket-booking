import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { cancelBooking, getMyBookings } from "../api/bookings";
import { bookingFixture, futureIso, renderWithAuth } from "../test/helpers";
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
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("cancels a booking after confirmation and updates its status", async () => {
    const userEventApi = userEvent.setup();
    getMyBookings.mockResolvedValue([bookingFixture()]);
    cancelBooking.mockResolvedValue(
      bookingFixture({ status: "CANCELLED", cancelled_at: futureIso(-1) }),
    );
    vi.spyOn(window, "confirm").mockReturnValue(true);

    renderWithAuth(<BookingsPage />, { user });
    await screen.findByText("Summer Night");

    await userEventApi.click(screen.getByRole("button", { name: "Cancel booking" }));

    await waitFor(() => expect(cancelBooking).toHaveBeenCalledWith(42));
    expect(await screen.findByText("Booking #42 was cancelled.")).toBeInTheDocument();
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel booking" }),
    ).not.toBeInTheDocument();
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
    vi.spyOn(window, "confirm").mockReturnValue(true);

    renderWithAuth(<BookingsPage />, { user });
    await screen.findByText("Summer Night");

    await userEventApi.click(screen.getByRole("button", { name: "Cancel booking" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Event has already started");
  });
});
