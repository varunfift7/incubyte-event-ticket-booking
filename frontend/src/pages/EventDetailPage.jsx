import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  Ticket,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { bookTickets } from "../api/bookings";
import { getErrorMessage } from "../api/client";
import { getEvent } from "../api/events";
import { useAuth } from "../auth/AuthContext";
import { FadeIn } from "../components/MotionPrimitives";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import { getCategoryTheme } from "../utils/categoryTheme";
import { formatDateParts, formatDateTime, formatMoney, isEventPast } from "../utils/format";

export default function EventDetailPage() {
  const { eventId } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [tickets, setTickets] = useState("1");
  const [booking, setBooking] = useState(null);
  const [bookingError, setBookingError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setError("");
    getEvent(eventId, controller.signal)
      .then((data) => {
        if (active) {
          setEvent(data);
          setTickets((current) => {
            const parsed = Number(current);
            if (Number.isInteger(parsed) && parsed >= 1 && parsed <= data.available_seats) {
              return current;
            }
            return data.available_seats > 0 ? "1" : "0";
          });
        }
      })
      .catch((requestError) => {
        if (active && requestError.code !== "ERR_CANCELED") {
          setError(getErrorMessage(requestError, "Unable to load this event."));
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
  }, [eventId, reloadKey]);

  async function handleBook(eventObject) {
    eventObject.preventDefault();
    setBookingError("");
    setBooking(null);

    const quantity = Number(tickets);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setBookingError("Choose at least one ticket.");
      return;
    }
    if (quantity > event.available_seats) {
      setBookingError(`Only ${event.available_seats} seats are available.`);
      return;
    }

    setSubmitting(true);
    try {
      const created = await bookTickets(event.id, quantity);
      setBooking(created);
      setEvent(created.event);
      setTickets(created.event.available_seats > 0 ? "1" : "0");
    } catch (requestError) {
      setBookingError(getErrorMessage(requestError, "Unable to complete the booking."));
    } finally {
      setSubmitting(false);
    }
  }

  function adjustTickets(delta) {
    const current = Number(tickets) || 1;
    const next = Math.min(event.available_seats, Math.max(1, current + delta));
    setTickets(String(next));
  }

  if (loading) {
    return <Spinner label="Loading event…" />;
  }

  if (error) {
    return (
      <div className="card mx-auto max-w-2xl space-y-4 p-8">
        <StatusMessage tone="error">{error}</StatusMessage>
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="btn btn-secondary"
            onClick={() => setReloadKey((key) => key + 1)}
            type="button"
          >
            Try again
          </button>
          <Link className="btn btn-ghost" to="/events">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to events
          </Link>
        </div>
      </div>
    );
  }

  if (!event) {
    return null;
  }

  const past = isEventPast(event.starts_at);
  const soldOut = event.available_seats === 0;
  const bookingDisabled = past || soldOut;
  const theme = getCategoryTheme(event.category);
  const CategoryIcon = theme.icon;
  const dateParts = formatDateParts(event.starts_at);
  const parsedTickets = Number(tickets);
  const validQuantity = Number.isInteger(parsedTickets) && parsedTickets > 0 ? parsedTickets : 0;
  const estimatedTotal = Number(event.ticket_price) * validQuantity;
  const quickAmounts = [1, 2, 4].filter((count) => count <= event.available_seats);

  return (
    <FadeIn className="space-y-6">
      <div>
        <Link
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-brand-700"
          to="/events"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to events
        </Link>
      </div>

      <section className="grid gap-6 lg:grid-cols-[1.85fr_1fr] lg:items-start">
        <article className="card overflow-hidden">
          <div
            className={`relative bg-gradient-to-br ${theme.gradient} px-6 py-8 text-white sm:px-8`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 90% 15%, rgba(255,255,255,0.6) 0, transparent 45%)",
              }}
            />

            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur-xs">
                    <CategoryIcon aria-hidden="true" className="h-3.5 w-3.5" />
                    {event.category}
                  </span>
                  <span className="rounded-md bg-black/25 px-2.5 py-1 font-mono text-xs font-semibold text-white/95">
                    {event.code}
                  </span>
                  {past && (
                    <span className="badge bg-slate-900/75 text-slate-100">Past event</span>
                  )}
                  {!past && soldOut && (
                    <span className="badge bg-rose-500 text-white">Sold out</span>
                  )}
                  {!past && !soldOut && event.available_seats <= 5 && (
                    <span className="badge bg-amber-400 text-amber-950">
                      Only {event.available_seats} left
                    </span>
                  )}
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                  {event.name}
                </h1>
              </div>

              <div className="flex flex-col items-center rounded-2xl bg-white/95 px-4 py-2.5 text-center text-slate-900 shadow-md">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-700">
                  {dateParts.month}
                </span>
                <span className="text-2xl font-extrabold leading-tight">{dateParts.day}</span>
                <span className="text-[11px] font-medium text-slate-500">{dateParts.time}</span>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Calendar aria-hidden="true" className="h-4 w-4 text-brand-600" />
                  Starts
                </dt>
                <dd className="mt-1.5 text-base font-semibold text-slate-900">
                  {formatDateTime(event.starts_at)}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <MapPin aria-hidden="true" className="h-4 w-4 text-brand-600" />
                  Venue
                </dt>
                <dd className="mt-1.5 text-base font-semibold text-slate-900">{event.venue}</dd>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Ticket aria-hidden="true" className="h-4 w-4 text-brand-600" />
                  Ticket price
                </dt>
                <dd className="mt-1.5 text-xl font-extrabold text-slate-900">
                  {formatMoney(event.ticket_price)}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Users aria-hidden="true" className="h-4 w-4 text-brand-600" />
                  Seats available
                </dt>
                <dd className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-xl font-extrabold text-slate-900">
                    {event.available_seats}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {soldOut ? "none remaining" : "ready to book"}
                  </span>
                </dd>
              </div>
            </dl>

            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 text-xs leading-relaxed text-slate-600">
              <strong className="font-semibold text-slate-800">Booking protection:</strong> Your
              unit price is locked at checkout and seats are reserved atomically. Eligible
              bookings can be cancelled anytime before the event starts.
            </div>
          </div>
        </article>

        <aside className="card h-fit p-6 lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Book tickets</h2>
              <p className="text-xs text-slate-500">Instant confirmation · No hidden fees</p>
            </div>
            <span className="text-lg font-extrabold text-brand-700">
              {formatMoney(event.ticket_price)}
            </span>
          </div>

          {booking && (
            <div className="mt-5 space-y-4">
              <StatusMessage tone="success">
                <p className="font-semibold">
                  Booking confirmed (#{booking.id}) for {booking.ticket_count} ticket
                  {booking.ticket_count === 1 ? "" : "s"}. Total {formatMoney(booking.total_price)}.
                </p>
              </StatusMessage>

              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 text-sm">
                <div className="flex items-center gap-2 font-bold text-emerald-900">
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-600" />
                  Pass reserved
                </div>
                <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <dt>Unit price snapshot</dt>
                    <dd className="font-semibold text-slate-900">
                      {formatMoney(booking.unit_price)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Tickets</dt>
                    <dd className="font-semibold text-slate-900">{booking.ticket_count}</dd>
                  </div>
                  <div className="flex justify-between border-t border-emerald-200/60 pt-1.5 text-sm font-bold text-slate-900">
                    <dt>Total paid</dt>
                    <dd>{formatMoney(booking.total_price)}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col gap-2">
                <Link className="btn btn-primary w-full" to="/bookings">
                  View my bookings
                </Link>
                {!bookingDisabled && (
                  <button
                    className="btn btn-secondary w-full"
                    onClick={() => setBooking(null)}
                    type="button"
                  >
                    Book more tickets
                  </button>
                )}
              </div>
            </div>
          )}

          {!booking && past && (
            <div className="mt-5">
              <StatusMessage tone="info">
                This event has already started, so tickets can no longer be booked.
              </StatusMessage>
            </div>
          )}

          {!booking && !past && soldOut && (
            <div className="mt-5">
              <StatusMessage tone="info">
                This event is sold out. Check back later in case seats are added.
              </StatusMessage>
            </div>
          )}

          {!booking && !bookingDisabled && !user && (
            <div className="mt-5 space-y-4">
              <StatusMessage tone="info">
                <Link
                  className="font-semibold text-brand-700 hover:underline"
                  state={{ from: location.pathname }}
                  to="/login"
                >
                  Log in
                </Link>{" "}
                to book tickets for this event.
              </StatusMessage>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  className="btn btn-primary w-full"
                  state={{ from: location.pathname }}
                  to="/login"
                >
                  Log in
                </Link>
                <Link className="btn btn-secondary w-full" to="/register">
                  Register
                </Link>
              </div>
            </div>
          )}

          {!booking && !bookingDisabled && user && (
            <form className="mt-5 space-y-5" onSubmit={handleBook}>
              {bookingError && <StatusMessage tone="error">{bookingError}</StatusMessage>}

              <div>
                <div className="flex items-center justify-between">
                  <label className="label mb-0" htmlFor="ticket-count">
                    Number of tickets
                  </label>
                  <span className="text-xs font-medium text-slate-500">
                    {event.available_seats} seat{event.available_seats === 1 ? "" : "s"} available
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <button
                    aria-label="Decrease tickets"
                    className="btn btn-secondary h-11 w-11 shrink-0 p-0"
                    disabled={submitting || validQuantity <= 1}
                    onClick={() => adjustTickets(-1)}
                    type="button"
                  >
                    <Minus aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <input
                    className="input h-11 text-center font-mono text-base font-bold"
                    id="ticket-count"
                    max={event.available_seats}
                    min="1"
                    onChange={(eventObject) => setTickets(eventObject.target.value)}
                    step="1"
                    type="number"
                    value={tickets}
                  />
                  <button
                    aria-label="Increase tickets"
                    className="btn btn-secondary h-11 w-11 shrink-0 p-0"
                    disabled={submitting || validQuantity >= event.available_seats}
                    onClick={() => adjustTickets(1)}
                    type="button"
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>

                {quickAmounts.length > 1 && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="text-xs text-slate-500">Quick select:</span>
                    {quickAmounts.map((count) => (
                      <button
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          validQuantity === count
                            ? "bg-brand-600 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                        key={count}
                        onClick={() => setTickets(String(count))}
                        type="button"
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    {validQuantity} × {formatMoney(event.ticket_price)}
                  </span>
                  <span>{formatMoney(estimatedTotal)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-sm">
                  <span className="font-semibold text-slate-700">Estimated total</span>
                  <strong className="text-lg font-extrabold text-slate-900">
                    {formatMoney(estimatedTotal)}
                  </strong>
                </div>
              </div>

              <button className="btn btn-primary w-full py-3" disabled={submitting} type="submit">
                <Ticket aria-hidden="true" className="h-4 w-4" />
                {submitting ? "Booking…" : "Confirm booking"}
              </button>
            </form>
          )}
        </aside>
      </section>
    </FadeIn>
  );
}
