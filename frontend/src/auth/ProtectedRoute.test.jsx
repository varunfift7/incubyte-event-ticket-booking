import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import ProtectedRoute from "../auth/ProtectedRoute";
import { renderWithAuth } from "../test/helpers";

function guardedRoutes(role) {
  return (
    <Routes>
      <Route element={<ProtectedRoute role={role} />}>
        <Route path="/bookings" element={<p>Secret bookings</p>} />
        <Route path="/admin" element={<p>Secret admin</p>} />
      </Route>
      <Route path="/login" element={<p>Login screen</p>} />
    </Routes>
  );
}

describe("ProtectedRoute", () => {
  it("redirects unauthenticated visitors to login", () => {
    renderWithAuth(guardedRoutes(), { initialEntries: ["/bookings"] });

    expect(screen.getByText("Login screen")).toBeInTheDocument();
    expect(screen.queryByText("Secret bookings")).not.toBeInTheDocument();
  });

  it("blocks a customer from an admin-only route", () => {
    renderWithAuth(guardedRoutes("ADMIN"), {
      user: { id: 1, full_name: "Customer", email: "c@example.com", role: "USER" },
      initialEntries: ["/admin"],
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Admin access is required");
    expect(screen.queryByText("Secret admin")).not.toBeInTheDocument();
  });

  it("allows an authenticated user through a protected route", () => {
    renderWithAuth(guardedRoutes(), {
      user: { id: 1, full_name: "Customer", email: "c@example.com", role: "USER" },
      initialEntries: ["/bookings"],
    });

    expect(screen.getByText("Secret bookings")).toBeInTheDocument();
  });
});
