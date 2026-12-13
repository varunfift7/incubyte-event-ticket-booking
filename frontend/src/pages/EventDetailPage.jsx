import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { bookTickets } from "../api/bookings";
import { getErrorMessage } from "../api/client";
import { getEvent } from "../api/events";
import { useAuth } from "../auth/AuthContext";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import { formatDateTime, formatPrice, isEventPast } from "../utils/format";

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
      setTickets("1");
    } catch (requestError) {
      setBookingError(getErrorMessage(requestError, "Unable to complete the booking."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <Spinner label="Loading event…" />;
  }

  if (error) {
    return (
      <div className="space-y-3">
        <StatusMessage tone="error">{error}</StatusMessage>
        <button
          className="btn btn-secondary"
          onClick={() => setReloadKey((key) => key + 1)}
          type="button"
        >
          Try again
        </button>
        <p>
          <Link className="font-semibold text-brand-700 hover:underline" to="/events">
            Back to events
          </Link>
        </p>
      </div>
    );
  }

  if (!event) {
    return null;
  }

  const past = isEventPast(event.starts_at);
  const soldOut = event.available_seats === 0;
  const bookingDisabled = past || soldOut;

  return (
    <section className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <article className="card p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="badge bg-brand-50 text-brand-700">{event.category}</span>
          <span className="badge bg-slate-100 text-slate-600">{event.code}</span>
          {past && <span className="badge bg-slate-100 text-slate-600">Past event</span>}
          {!past && soldOut && <span className="badge bg-rose-100 text-rose-700">Sold out</span>}
        </div>

        <h1 className="text-3xl font-bold text-slate-900">{event.name}</h1>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-slate-500">Starts</dt>
            <dd className="mt-1 text-slate-900">{formatDateTime(event.starts_at)}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500">Venue</dt>
            <dd className="mt-1 text-slate-900">{event.venue}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500">Ticket price</dt>
            <dd className="mt-1 text-slate-900">{formatPrice(event.ticket_price)}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500">Seats available</dt>
            <dd className="mt-1 text-slate-900">{event.available_seats}</dd>
          </div>
        </dl>

        <p className="mt-6">
          <Link className="font-semibold text-brand-700 hover:underline" to="/events">
            ← Back to events
          </Link>
        </p>
      </article>

      <aside className="card h-fit p-6">
        <h2 className="text-lg font-semibold text-slate-900">Book tickets</h2>

        {booking && (
          <div className="mt-4">
            <StatusMessage tone="success">
              Booking confirmed (#{booking.id}) for {booking.ticket_count} ticket
              {booking.ticket_count === 1 ? "" : "s"}. Total {formatPrice(booking.total_price)}.
            </StatusMessage>
            <p className="mt-3 text-sm text-slate-600">
              <Link className="font-semibold text-brand-700 hover:underline" to="/bookings">
                View my bookings
              </Link>
            </p>
          </div>
        )}

        {!booking && past && (
          <div className="mt-4">
            <StatusMessage tone="info">
              This event has already started, so tickets can no longer be booked.
            </StatusMessage>
          </div>
        )}

        {!booking && !past && soldOut && (
          <div className="mt-4">
            <StatusMessage tone="info">
              This event is sold out. Check back later in case seats are added.
            </StatusMessage>
          </div>
        )}

        {!booking && !bookingDisabled && !user && (
          <div className="mt-4">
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
          </div>
        )}

        {!booking && !bookingDisabled && user && (
          <form className="mt-4 space-y-4" onSubmit={handleBook}>
            {bookingError && <StatusMessage tone="error">{bookingError}</StatusMessage>}

            <div>
              <label className="label" htmlFor="ticket-count">
                Number of tickets
              </label>
              <input
                className="input"
                id="ticket-count"
                max={event.available_seats}
                min="1"
                onChange={(eventObject) => setTickets(eventObject.target.value)}
                step="1"
                type="number"
                value={tickets}
              />
              <p className="mt-1 text-xs text-slate-500">
                {event.available_seats} seat{event.available_seats === 1 ? "" : "s"} available.
              </p>
            </div>

            <p className="text-sm text-slate-600">
              Estimated total:{" "}
              <strong>
                {formatPrice(Number(event.ticket_price) * (Number(tickets) || 0))}
              </strong>
            </p>

            <button className="btn btn-primary w-full" disabled={submitting} type="submit">
              {submitting ? "Booking…" : "Confirm booking"}
            </button>
          </form>
        )}
      </aside>
    </section>
  );
}
