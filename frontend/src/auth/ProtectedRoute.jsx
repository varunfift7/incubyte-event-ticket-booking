import { ShieldAlert } from "lucide-react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";

import Spinner from "../components/Spinner";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ role }) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <Spinner label="Checking your session…" />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && user.role !== role) {
    return (
      <section className="card mx-auto max-w-lg p-8 text-center" role="alert">
        <span
          aria-hidden="true"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400"
        >
          <ShieldAlert className="h-6 w-6" />
        </span>
        <h1 className="mt-4 font-display text-xl font-bold uppercase tracking-wide text-white">
          Restricted area
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Admin access is required to view this page.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link className="btn btn-primary" to="/events">
            Browse events
          </Link>
          <Link className="btn btn-secondary" to="/bookings">
            My bookings
          </Link>
        </div>
      </section>
    );
  }

  return <Outlet />;
}
