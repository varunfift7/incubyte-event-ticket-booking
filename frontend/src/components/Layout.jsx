import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, LogOut, Menu, ShieldCheck, Ticket, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

function navClass({ isActive }) {
  return [
    "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-150",
    isActive
      ? "bg-brand-50 text-brand-700 shadow-xs ring-1 ring-brand-200/70"
      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
  ].join(" ");
}

function getInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  function handleLogout() {
    logout();
    setMobileMenuOpen(false);
    navigate("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        href="#main-content"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link className="group flex items-center gap-2.5" to="/events">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-sm transition-transform duration-150 group-hover:scale-105">
              <Ticket aria-hidden="true" className="h-5 w-5" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                Event Tickets
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Live experiences &amp; passes
              </span>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1.5 md:flex">
            <NavLink className={navClass} to="/events">
              <CalendarDays aria-hidden="true" className="h-4 w-4" />
              Events
            </NavLink>

            {user && (
              <NavLink className={navClass} to="/bookings">
                <Ticket aria-hidden="true" className="h-4 w-4" />
                My bookings
              </NavLink>
            )}

            {user?.role === "ADMIN" && (
              <NavLink className={navClass} to="/admin">
                <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                Admin
              </NavLink>
            )}

            {!user && (
              <div className="ml-2 flex items-center gap-2 border-l border-slate-200 pl-3">
                <NavLink className={navClass} to="/login">
                  Log in
                </NavLink>
                <Link className="btn btn-primary btn-sm px-4 py-2 text-sm" to="/register">
                  Create account
                </Link>
              </div>
            )}

            {user && (
              <div className="ml-2 flex items-center gap-3 border-l border-slate-200 pl-4">
                <div className="flex items-center gap-2.5" title={user.email}>
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                      user.role === "ADMIN"
                        ? "bg-violet-100 text-violet-700 ring-1 ring-violet-200"
                        : "bg-brand-100 text-brand-700 ring-1 ring-brand-200"
                    }`}
                  >
                    {getInitials(user.full_name)}
                  </span>
                  <div className="text-left leading-tight">
                    <div className="max-w-[140px] truncate text-sm font-semibold text-slate-800">
                      {user.full_name}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">
                      {user.role === "ADMIN" ? "Administrator" : "Customer"}
                    </div>
                  </div>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={handleLogout}
                  type="button"
                >
                  <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                  Log out
                </button>
              </div>
            )}
          </nav>

          <button
            aria-controls="mobile-nav"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 md:hidden"
            onClick={() => setMobileMenuOpen((open) => !open)}
            type="button"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              animate={{ height: "auto", opacity: 1 }}
              className="overflow-hidden border-t border-slate-200/80 bg-white md:hidden"
              exit={{ height: 0, opacity: 0 }}
              id="mobile-nav"
              initial={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="space-y-1 px-4 py-4">
                <NavLink className={`${navClass} w-full`} to="/events">
                  <CalendarDays aria-hidden="true" className="h-4 w-4" />
                  Events
                </NavLink>
                {user && (
                  <NavLink className={`${navClass} w-full`} to="/bookings">
                    <Ticket aria-hidden="true" className="h-4 w-4" />
                    My bookings
                  </NavLink>
                )}
                {user?.role === "ADMIN" && (
                  <NavLink className={`${navClass} w-full`} to="/admin">
                    <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                    Admin
                  </NavLink>
                )}

                {!user && (
                  <div className="grid grid-cols-2 gap-2 pt-3">
                    <NavLink className="btn btn-secondary w-full" to="/login">
                      Log in
                    </NavLink>
                    <NavLink className="btn btn-primary w-full" to="/register">
                      Register
                    </NavLink>
                  </div>
                )}

                {user && (
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {user.full_name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {user.email} · {user.role === "ADMIN" ? "Admin" : "User"}
                      </p>
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={handleLogout} type="button">
                      <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8" id="main-content">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200/80 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Ticket aria-hidden="true" className="h-4 w-4 text-brand-600" />
            <span className="font-semibold text-slate-700">Event Tickets</span>
            <span>·</span>
            <span>Real-time seat reservation platform</span>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <Link className="transition hover:text-brand-700" to="/events">
              Browse events
            </Link>
            {user && (
              <Link className="transition hover:text-brand-700" to="/bookings">
                My bookings
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link className="transition hover:text-brand-700" to="/admin">
                Admin console
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
