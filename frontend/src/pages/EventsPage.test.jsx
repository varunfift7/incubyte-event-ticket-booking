import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { searchEvents } from "../api/events";
import { eventFixture, renderWithAuth } from "../test/helpers";
import EventsPage from "./EventsPage";

vi.mock("../api/events", () => ({
  searchEvents: vi.fn(),
}));

describe("EventsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders upcoming events returned by the API", async () => {
    searchEvents.mockResolvedValue([eventFixture()]);

    renderWithAuth(<EventsPage />);

    expect((await screen.findAllByText("Summer Night")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("City Hall").length).toBeGreaterThanOrEqual(1);
    expect(searchEvents).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 12, offset: 0 }),
      expect.anything(),
    );
  });

  it("shows an empty state when nothing matches", async () => {
    searchEvents.mockResolvedValue([]);

    renderWithAuth(<EventsPage />);

    expect(
      await screen.findByText(/No upcoming events match your filters/),
    ).toBeInTheDocument();
  });

  it("shows the API error and offers a retry", async () => {
    searchEvents.mockRejectedValue({
      response: { data: { detail: "Server unavailable" } },
    });

    renderWithAuth(<EventsPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("applies the search text and venue filter and resets pagination", async () => {
    const user = userEvent.setup();
    searchEvents.mockResolvedValue([eventFixture()]);

    renderWithAuth(<EventsPage />);
    await screen.findAllByText("Summer Night");
    vi.clearAllMocks();

    await user.type(screen.getByLabelText("Search"), "music");
    await user.type(screen.getByLabelText("Venue"), "City Hall");
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() =>
      expect(searchEvents).toHaveBeenCalledWith(
        expect.objectContaining({ q: "music", venue: "City Hall", offset: 0 }),
        expect.anything(),
      ),
    );
  });

  it("validates inverted price ranges before calling the API", async () => {
    const user = userEvent.setup();
    searchEvents.mockResolvedValue([eventFixture()]);

    renderWithAuth(<EventsPage />);
    await screen.findAllByText("Summer Night");
    vi.clearAllMocks();

    await user.click(screen.getByRole("button", { name: /Date & price filters/i }));
    await user.type(screen.getByLabelText("Min price"), "200");
    await user.type(screen.getByLabelText("Max price"), "50");
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Minimum price cannot exceed maximum price.",
    );
    expect(searchEvents).not.toHaveBeenCalled();
  });
});
