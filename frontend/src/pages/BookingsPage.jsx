import { Calendar, CheckCircle2, Clock, MapPin, Ticket, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { cancelBooking, getMyBookings } from "../api/bookings";
import { getErrorMessage } from "../api/client";
import ConfirmDialog from "../components/ConfirmDialog";
import { FadeIn, StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import { formatDateTime, formatMoney, isEventPast } from "../utils/format";

export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setError("");
    getMyBookings(controller.signal)
      .then((data) => {
        if (active) {
          setBookings(data);
        }
      })
      .catch((requestError) => {
        if (active && requestError.code !== "ERR_CANCELED") {
          setError(getErrorMessage(requestError, "Unable to load your bookings."));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  const counts = useMemo(() => {
    const confirmed = bookings.filter((item) => item.status === "CONFIRMED").length;
    const cancelled = bookings.filter((item) => item.status === "CANCELLED").length;
    return { all: bookings.length, confirmed, cancelled };
  }, [bookings]);

  const visibleBookings = useMemo(() => {
    if (statusFilter === "ALL") {
      return bookings;
    }
    return bookings.filter((item) => item.status === statusFilter);
  }, [bookings, statusFilter]);

  async function handleConfirmCancel() {
    if (!confirmTarget) {
      return;
    }

    const target = confirmTarget;
    setCancellingId(target.id);
    setError("");
    setMessage("");
    try {
      const updated = await cancelBooking(target.id);
      setBookings((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setMessage(`Booking #${updated.id} was cancelled.`);
      setConfirmTarget(null);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to cancel this booking."));
      setConfirmTarget(null);
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section className="space-y-6">
      <FadeIn>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">My bookings</h1>
            <p className="mt-1 text-sm text-slate-600">
              Your complete ticket history. Cancel eligible bookings before the event starts to
              release seats.
            </p>
          </div>
          <Link className="btn btn-secondary btn-sm self-start sm:self-auto" to="/events">
            Browse more events
          </Link>
        </div>
      </FadeIn>

      {!loading && bookings.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total bookings
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{counts.all}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
              Confirmed
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{counts.confirmed}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Cancelled
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{counts.cancelled}</p>
          </div>
        </div>
      )}

      {message && <StatusMessage tone="success">{message}</StatusMessage>}
      {error && <StatusMessage tone="error">{error}</StatusMessage>}

      {!loading && bookings.length > 0 && (
        <div aria-label="Filter bookings by status" className="flex flex-wrap gap-2" role="tablist">
          {[
            { key: "ALL", label: `All (${counts.all})` },
            { key: "CONFIRMED", label: `Confirmed (${counts.confirmed})` },
            { key: "CANCELLED", label: `Cancelled (${counts.cancelled})` },
          ].map((tab) => (
            <button
              aria-selected={statusFilter === tab.key}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? "bg-brand-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              role="tab"
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div>
        {loading && <Spinner label="Loading your bookings…" />}

        {!loading && !error && bookings.length === 0 && (
          <div className="card flex flex-col items-center px-6 py-14 text-center">
            <span
              aria-hidden="true"
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"
            >
              <Ticket className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-slate-900">You have no bookings yet</h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-600">
              Explore upcoming concerts, conferences, and shows to reserve your first pass.
            </p>
            <Link className="btn btn-primary mt-5" to="/events">
              Browse upcoming events
            </Link>
          </div>
        )}

        {!loading && error && (
          <button
            className="btn btn-secondary mt-3"
            onClick={() => setReloadKey((key) => key + 1)}
            type="button"
          >
            Try again
          </button>
        )}

        {!loading && bookings.length > 0 && visibleBookings.length === 0 && (
          <StatusMessage tone="info">No bookings match the selected status filter.</StatusMessage>
        )}

        {!loading && visibleBookings.length > 0 && (
          <StaggerGrid className="space-y-4">
            {visibleBookings.map((booking) => {
              const cancelled = booking.status === "CANCELLED";
              const past = isEventPast(booking.event.starts_at);
              const canCancel = !cancelled && !past;
              return (
                <StaggerItem key={booking.id}>
                  <article className="card relative overflow-hidden p-5 sm:p-6">
                    <div
                      aria-hidden="true"
                      className={`absolute inset-y-0 left-0 w-1.5 ${
                        cancelled ? "bg-slate-300" : "bg-emerald-500"
                      }`}
                    />

                    <div className="flex flex-col gap-5 pl-2 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
                            Booking #{booking.id}
                          </span>
                          <span className="badge bg-brand-50 text-brand-700">
                            {booking.event.category}
                          </span>
                          <span
                            className={`badge ${
                              cancelled
                                ? "bg-slate-100 text-slate-600"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {cancelled ? (
                              <XCircle aria-hidden="true" className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                            )}
                            {cancelled ? "Cancelled" : "Confirmed"}
                          </span>
                        </div>

                        <h2 className="text-xl font-bold text-slate-900">
                          <Link
                            className="transition hover:text-brand-700"
                            to={`/events/${booking.event.id}`}
                          >
                            {booking.event.name}
                          </Link>
                        </h2>

                        <dl className="grid gap-x-6 gap-y-2 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
                          <div className="flex items-center gap-2">
                            <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
                            <dt className="sr-only">When</dt>
                            <dd>{formatDateTime(booking.event.starts_at)}</dd>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
                            <dt className="sr-only">Venue</dt>
                            <dd>{booking.event.venue}</dd>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
                            <dt className="font-medium text-slate-700">Booked:</dt>
                            <dd>{formatDateTime(booking.booked_at)}</dd>
                          </div>
                          {booking.cancelled_at && (
                            <div className="flex items-center gap-2">
                              <dt className="font-medium text-slate-700">Cancelled:</dt>
                              <dd>{formatDateTime(booking.cancelled_at)}</dd>
                            </div>
                          )}
                        </dl>
                      </div>

                      <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between lg:shrink-0 lg:flex-col lg:items-end lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                        <div className="flex items-baseline gap-4 lg:flex-col lg:items-end lg:gap-1">
                          <div className="text-xs text-slate-500">
                            Tickets:{" "}
                            <span className="font-bold text-slate-900">{booking.ticket_count}</span>{" "}
                            × {formatMoney(booking.unit_price)}
                          </div>
                          <div className="text-xl font-extrabold text-slate-900">
                            {formatMoney(booking.total_price)}
                          </div>
                        </div>

                        {canCancel ? (
                          <button
                            className="btn btn-danger btn-sm"
                            disabled={cancellingId === booking.id}
                            onClick={() => setConfirmTarget(booking)}
                            type="button"
                          >
                            {cancellingId === booking.id ? "Cancelling…" : "Cancel booking"}
                          </button>
                        ) : (
                          <p className="max-w-[220px] text-xs text-slate-500 lg:text-right">
                            {cancelled
                              ? "This booking is already cancelled."
                              : "Cancellation is closed because the event has started."}
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        )}
      </div>

      <ConfirmDialog
        busy={Boolean(cancellingId)}
        cancelLabel="Keep booking"
        confirmLabel="Confirm cancellation"
        description={
          confirmTarget
            ? `Cancel booking #${confirmTarget.id} for "${confirmTarget.event.name}" (${confirmTarget.ticket_count} ticket${confirmTarget.ticket_count === 1 ? "" : "s"})? Your seats will be released immediately.`
            : ""
        }
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleConfirmCancel}
        open={Boolean(confirmTarget)}
        title="Cancel this booking?"
        tone="danger"
      />
    </section>
  );
}
