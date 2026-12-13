import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import LoginPage from "../pages/LoginPage";
import { renderWithAuth } from "../test/helpers";

function loginRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/events" element={<h1>Events home</h1>} />
      <Route path="/admin" element={<h1>Admin console</h1>} />
    </Routes>
  );
}

describe("LoginPage", () => {
  it("rejects an invalid email before calling the API", async () => {
    const user = userEvent.setup();
    const { authValue } = renderWithAuth(loginRoutes(), { initialEntries: ["/login"] });

    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(authValue.login).not.toHaveBeenCalled();
  });

  it("logs in a regular user and redirects to the events page", async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue({ id: 1, role: "USER" });
    renderWithAuth(loginRoutes(), { initialEntries: ["/login"], value: { login } });

    await user.type(screen.getByLabelText("Email"), "customer@example.com");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Events home" })).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith("customer@example.com", "secret123");
  });

  it("logs in an admin and redirects to the admin dashboard", async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue({ id: 9, role: "ADMIN" });
    renderWithAuth(loginRoutes(), { initialEntries: ["/login"], value: { login } });

    await user.type(screen.getByLabelText("Email"), "admin@example.com");
    await user.type(screen.getByLabelText("Password"), "AdminSecret123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Admin console" })).toBeInTheDocument();
  });

  it("toggles password visibility", async () => {
    const user = userEvent.setup();
    renderWithAuth(loginRoutes(), { initialEntries: ["/login"] });

    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");
  });

  it("shows the API error when credentials are rejected", async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockRejectedValue({
      response: { status: 401, data: { detail: "Invalid email or password" } },
    });
    renderWithAuth(loginRoutes(), { initialEntries: ["/login"], value: { login } });

    await user.type(screen.getByLabelText("Email"), "customer@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });
});
