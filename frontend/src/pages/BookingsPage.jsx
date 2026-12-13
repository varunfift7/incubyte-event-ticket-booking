import { Calendar, CheckCircle2, Clock, MapPin, QrCode, Ticket, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { cancelBooking, getMyBookings } from "../api/bookings";
import { getErrorMessage } from "../api/client";
import ConfirmDialog from "../components/ConfirmDialog";
import { FadeIn, StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import TicketPassModal from "../components/TicketPassModal";
import { formatDateTime, formatMoney, isEventPast } from "../utils/format";

export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [passTarget, setPassTarget] = useState(null);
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
            <h1 className="font-display text-2xl font-extrabold uppercase tracking-wider text-white sm:text-3xl">
              My bookings
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Your complete ticket history. View digital passes or cancel eligible bookings before
              the event starts.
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
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Total bookings
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-white">{counts.all}</p>
          </div>
          <div className="card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Confirmed
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-white">
              {counts.confirmed}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Cancelled
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-white">
              {counts.cancelled}
            </p>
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
              className={`rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                statusFilter === tab.key
                  ? "bg-brand-500 text-white shadow-glow"
                  : "border border-white/10 bg-obsidian-850 text-zinc-300 hover:border-white/25 hover:text-white"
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
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/20 text-brand-400"
            >
              <Ticket className="h-7 w-7" />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold uppercase tracking-wide text-white">
              You have no bookings yet
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-zinc-400">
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
                        cancelled ? "bg-zinc-600" : "bg-brand-500"
                      }`}
                    />

                    <div className="flex flex-col gap-5 pl-2 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-300">
                            Booking #{booking.id}
                          </span>
                          <span className="badge bg-obsidian-900 text-zinc-200 ring-1 ring-white/15">
                            {booking.event.category}
                          </span>
                          <span
                            className={`badge ${
                              cancelled
                                ? "bg-zinc-800 text-zinc-300"
                                : "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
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

                        <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white sm:text-xl">
                          <Link
                            className="transition hover:text-brand-400"
                            to={`/events/${booking.event.id}`}
                          >
                            {booking.event.name}
                          </Link>
                        </h2>

                        <dl className="grid gap-x-6 gap-y-2 text-sm text-zinc-400 sm:grid-cols-2 lg:grid-cols-3">
                          <div className="flex items-center gap-2">
                            <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-500" />
                            <dt className="sr-only">When</dt>
                            <dd>{formatDateTime(booking.event.starts_at)}</dd>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-500" />
                            <dt className="sr-only">Venue</dt>
                            <dd>{booking.event.venue}</dd>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-500" />
                            <dt className="font-medium text-zinc-300">Booked:</dt>
                            <dd>{formatDateTime(booking.booked_at)}</dd>
                          </div>
                          {booking.cancelled_at && (
                            <div className="flex items-center gap-2">
                              <dt className="font-medium text-zinc-300">Cancelled:</dt>
                              <dd>{formatDateTime(booking.cancelled_at)}</dd>
                            </div>
                          )}
                        </dl>
                      </div>

                      <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between lg:shrink-0 lg:flex-col lg:items-end lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                        <div className="flex items-baseline gap-4 lg:flex-col lg:items-end lg:gap-1">
                          <div className="text-xs text-zinc-400">
                            Tickets:{" "}
                            <span className="font-bold text-white">{booking.ticket_count}</span> ×{" "}
                            {formatMoney(booking.unit_price)}
                          </div>
                          <div className="font-display text-xl font-extrabold text-white">
                            {formatMoney(booking.total_price)}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!cancelled && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => setPassTarget(booking)}
                              type="button"
                            >
                              <QrCode aria-hidden="true" className="h-3.5 w-3.5 text-brand-400" />
                              View ticket pass
                            </button>
                          )}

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
                            <p className="max-w-[220px] text-xs text-zinc-500 lg:text-right">
                              {cancelled
                                ? "This booking is already cancelled."
                                : "Cancellation is closed because the event has started."}
                            </p>
                          )}
                        </div>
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

      <TicketPassModal
        booking={passTarget}
        onClose={() => setPassTarget(null)}
        open={Boolean(passTarget)}
      />
    </section>
  );
}
