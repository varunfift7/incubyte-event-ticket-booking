import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

function navClass({ isActive }) {
  return [
    "rounded-md px-3 py-2 text-sm font-medium transition",
    isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100",
  ].join(" ");
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Link className="text-lg font-bold text-slate-900" to="/events">
            Event Tickets
          </Link>
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1">
            <NavLink className={navClass} to="/events">
              Events
            </NavLink>
            {user && (
              <NavLink className={navClass} to="/bookings">
                My bookings
              </NavLink>
            )}
            {user?.role === "ADMIN" && (
              <NavLink className={navClass} to="/admin">
                Admin
              </NavLink>
            )}
            {!user && (
              <>
                <NavLink className={navClass} to="/login">
                  Log in
                </NavLink>
                <NavLink className={navClass} to="/register">
                  Register
                </NavLink>
              </>
            )}
            {user && (
              <div className="ml-0 flex items-center gap-3 sm:ml-2">
                <span className="text-sm text-slate-600" title={user.email}>
                  {user.full_name}
                  {user.role === "ADMIN" ? " (admin)" : ""}
                </span>
                <button className="btn btn-secondary btn-sm" onClick={handleLogout} type="button">
                  Log out
                </button>
              </div>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8" id="main-content">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <p className="mx-auto max-w-6xl px-4 text-sm text-slate-500">
          Event Ticket Booking System · Incubyte assessment
        </p>
      </footer>
    </div>
  );
}
