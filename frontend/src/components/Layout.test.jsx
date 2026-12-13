import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { renderWithAuth } from "../test/helpers";
import Layout from "./Layout";

function layoutRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/events" element={<p>Events content</p>} />
      </Route>
    </Routes>
  );
}

describe("Layout role-based navigation", () => {
  it("shows only public links to anonymous visitors", () => {
    renderWithAuth(layoutRoutes(), { initialEntries: ["/events"] });

    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Events" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "My bookings" })).not.toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("hides admin navigation from regular users", () => {
    renderWithAuth(layoutRoutes(), {
      initialEntries: ["/events"],
      user: { id: 1, full_name: "Alice User", email: "c@example.com", role: "USER" },
    });

    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Events" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "My bookings" })).toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    expect(within(nav).getByText("Alice User")).toBeInTheDocument();
    expect(within(nav).getByText("Customer")).toBeInTheDocument();
  });

  it("shows admin navigation to administrator accounts", () => {
    renderWithAuth(layoutRoutes(), {
      initialEntries: ["/events"],
      user: { id: 9, full_name: "Admin User", email: "a@example.com", role: "ADMIN" },
    });

    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Events" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "My bookings" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Admin" })).toBeInTheDocument();
    expect(within(nav).getByText("Administrator")).toBeInTheDocument();
  });
});
