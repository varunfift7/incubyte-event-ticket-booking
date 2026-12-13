import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import RegisterPage from "../pages/RegisterPage";
import { renderWithAuth } from "../test/helpers";

function registerRoutes() {
  return (
    <Routes>
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/events" element={<h1>Events home</h1>} />
    </Routes>
  );
}

async function fillRegistration(user, overrides = {}) {
  const values = {
    "Full name": "Alice Example",
    Email: "alice@example.com",
    Password: "secret123",
    "Confirm password": "secret123",
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) {
    await user.type(screen.getByLabelText(label), value);
  }
}

describe("RegisterPage", () => {
  it("rejects mismatched passwords before calling the API", async () => {
    const user = userEvent.setup();
    const { authValue } = renderWithAuth(registerRoutes(), {
      initialEntries: ["/register"],
    });

    await fillRegistration(user, { "Confirm password": "different123" });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Passwords do not match.")).toBeInTheDocument();
    expect(authValue.register).not.toHaveBeenCalled();
  });

  it("rejects a password shorter than eight characters", async () => {
    const user = userEvent.setup();
    const { authValue } = renderWithAuth(registerRoutes(), {
      initialEntries: ["/register"],
    });

    await fillRegistration(user, { Password: "short", "Confirm password": "short" });
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("Password must be at least 8 characters."),
    ).toBeInTheDocument();
    expect(authValue.register).not.toHaveBeenCalled();
  });

  it("registers and redirects to the events page", async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockResolvedValue({ id: 1, role: "USER" });
    renderWithAuth(registerRoutes(), {
      initialEntries: ["/register"],
      value: { register },
    });

    await fillRegistration(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Events home" })).toBeInTheDocument();
    expect(register).toHaveBeenCalledWith({
      fullName: "Alice Example",
      email: "alice@example.com",
      password: "secret123",
    });
  });

  it("shows the API error when registration fails", async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockRejectedValue({
      response: {
        status: 409,
        data: { detail: "An account with this email already exists" },
      },
    });
    renderWithAuth(registerRoutes(), {
      initialEntries: ["/register"],
      value: { register },
    });

    await fillRegistration(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists",
    );
  });
});
