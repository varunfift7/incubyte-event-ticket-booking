import { AnimatePresence, motion } from "framer-motion";
import { LogOut, MapPin, Menu, Search, ShieldCheck, Ticket, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

export function BrandStarburst({ className = "h-5 w-5" }) {
  return (
    <svg aria-hidden="true" className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 1.5L13.7 8.1L19.4 4.6L15.9 10.3L22.5 12L15.9 13.7L19.4 19.4L13.7 15.9L12 22.5L10.3 15.9L4.6 19.4L8.1 13.7L1.5 12L8.1 10.3L4.6 4.6L10.3 8.1L12 1.5Z" />
    </svg>
  );
}

function navClass({ isActive }) {
  return [
    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors duration-150",
    isActive ? "text-brand-400" : "text-zinc-300 hover:bg-white/5 hover:text-white",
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
  }, [location.pathname, location.hash]);

  function handleLogout() {
    logout();
    setMobileMenuOpen(false);
    navigate("/login");
  }

  function handleJumpTo(sectionId) {
    setMobileMenuOpen(false);
    if (location.pathname !== "/events") {
      navigate(`/events#${sectionId}`);
      return;
    }
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      if (sectionId === "events-filters") {
        const input = document.getElementById("filter-q");
        input?.focus({ preventScroll: true });
      }
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-obsidian-950 text-zinc-100">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        href="#main-content"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-obsidian-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link className="group flex items-center gap-2.5 text-white" to="/events">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-white ring-1 ring-white/15 transition-transform duration-200 group-hover:rotate-45 group-hover:text-brand-400">
              <BrandStarburst className="h-4 w-4" />
            </span>
            <span className="font-display text-sm font-bold uppercase tracking-[0.16em] text-white sm:text-base">
              Event Tickets
            </span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            <button
              aria-label="Jump to event search"
              className="rounded-lg p-2 text-zinc-300 transition hover:bg-white/5 hover:text-white"
              onClick={() => handleJumpTo("events-filters")}
              type="button"
            >
              <Search aria-hidden="true" className="h-4 w-4" />
            </button>

            <NavLink className={navClass} to="/events">
              Events
            </NavLink>

            <button
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-300 transition hover:bg-white/5 hover:text-white"
              onClick={() => handleJumpTo("nearby-map")}
              type="button"
            >
              <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-brand-400" />
              Map
            </button>

            {user && (
              <NavLink className={navClass} to="/bookings">
                <Ticket aria-hidden="true" className="h-3.5 w-3.5" />
                My bookings
              </NavLink>
            )}

            {user?.role === "ADMIN" && (
              <NavLink className={navClass} to="/admin">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-brand-400" />
                Admin
              </NavLink>
            )}

            {!user && (
              <div className="ml-3 flex items-center gap-2.5 border-l border-white/10 pl-4">
                <NavLink
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-300 transition hover:text-white"
                  to="/register"
                >
                  Register
                </NavLink>
                <Link
                  className="btn btn-primary btn-sm rounded-md px-5 py-2 text-xs font-bold uppercase tracking-wider"
                  to="/login"
                >
                  Log in
                </Link>
              </div>
            )}

            {user && (
              <div className="ml-3 flex items-center gap-3 border-l border-white/10 pl-4">
                <div className="flex items-center gap-2" title={user.email}>
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${
                      user.role === "ADMIN"
                        ? "bg-brand-500/25 text-brand-300 ring-1 ring-brand-500/50"
                        : "bg-white/10 text-white ring-1 ring-white/15"
                    }`}
                  >
                    {getInitials(user.full_name)}
                  </span>
                  <div className="text-left leading-tight">
                    <div className="max-w-[130px] truncate text-xs font-semibold text-white">
                      {user.full_name}
                    </div>
                    <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      {user.role === "ADMIN" ? "Administrator" : "Customer"}
                    </div>
                  </div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={handleLogout} type="button">
                  <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                  Log out
                </button>
              </div>
            )}
          </nav>

          <div className="flex items-center gap-2 md:hidden">
            <button
              aria-label="Search events"
              className="rounded-lg p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
              onClick={() => handleJumpTo("events-filters")}
              type="button"
            >
              <Search aria-hidden="true" className="h-5 w-5" />
            </button>
            <button
              aria-controls="mobile-nav"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex items-center justify-center rounded-lg border border-white/15 bg-obsidian-850 p-2 text-zinc-200 transition hover:bg-obsidian-800"
              onClick={() => setMobileMenuOpen((open) => !open)}
              type="button"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              animate={{ height: "auto", opacity: 1 }}
              className="overflow-hidden border-t border-white/10 bg-obsidian-900 md:hidden"
              exit={{ height: 0, opacity: 0 }}
              id="mobile-nav"
              initial={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="space-y-1 px-4 py-4">
                <NavLink className={`${navClass} w-full py-2.5`} to="/events">
                  Events
                </NavLink>
                <button
                  className="flex w-full items-center gap-1.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-300 hover:bg-white/5 hover:text-white"
                  onClick={() => handleJumpTo("nearby-map")}
                  type="button"
                >
                  <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-brand-400" />
                  Map &amp; Nearby
                </button>
                {user && (
                  <NavLink className={`${navClass} w-full py-2.5`} to="/bookings">
                    My bookings
                  </NavLink>
                )}
                {user?.role === "ADMIN" && (
                  <NavLink className={`${navClass} w-full py-2.5`} to="/admin">
                    Admin
                  </NavLink>
                )}

                {!user && (
                  <div className="grid grid-cols-2 gap-2 pt-3">
                    <NavLink className="btn btn-secondary w-full text-xs uppercase" to="/register">
                      Register
                    </NavLink>
                    <NavLink className="btn btn-primary w-full text-xs uppercase" to="/login">
                      Log in
                    </NavLink>
                  </div>
                )}

                {user && (
                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{user.full_name}</p>
                      <p className="truncate text-xs text-zinc-400">
                        {user.email} · {user.role === "ADMIN" ? "Admin" : "Customer"}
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

      <footer className="border-t border-white/10 bg-obsidian-950 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-zinc-400 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandStarburst className="h-4 w-4 text-brand-500" />
            <span className="font-display font-bold uppercase tracking-widest text-white">
              Event Tickets
            </span>
            <span className="text-zinc-600">·</span>
            <span>Every night has its story</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-semibold uppercase tracking-wider">
            <Link className="transition hover:text-brand-400" to="/events">
              Events
            </Link>
            {user && (
              <Link className="transition hover:text-brand-400" to="/bookings">
                My bookings
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link className="transition hover:text-brand-400" to="/admin">
                Admin
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
