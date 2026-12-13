import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { cancelBooking, getMyBookings } from "../api/bookings";
import { getErrorMessage } from "../api/client";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import { formatDateTime, formatPrice, isEventPast } from "../utils/format";

export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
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

  async function handleCancel(booking) {
    if (!window.confirm("Cancel this booking? The seats will be released.")) {
      return;
    }

    setCancellingId(booking.id);
    setError("");
    setMessage("");
    try {
      const updated = await cancelBooking(booking.id);
      setBookings((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setMessage(`Booking #${updated.id} was cancelled.`);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Unable to cancel this booking."));
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">My bookings</h1>
      <p className="mt-1 text-sm text-slate-600">
        Your booking history. Cancel before the event starts to release your seats.
      </p>

      <div className="mt-4 space-y-3">
        {message && <StatusMessage tone="success">{message}</StatusMessage>}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
      </div>

      <div className="mt-4">
        {loading && <Spinner label="Loading your bookings…" />}

        {!loading && !error && bookings.length === 0 && (
          <StatusMessage tone="info">
            You have no bookings yet.{" "}
            <Link className="font-semibold text-brand-700 hover:underline" to="/events">
              Browse upcoming events
            </Link>
            .
          </StatusMessage>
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

        {!loading && bookings.length > 0 && (
          <ul className="space-y-4">
            {bookings.map((booking) => {
              const cancelled = booking.status === "CANCELLED";
              const past = isEventPast(booking.event.starts_at);
              const canCancel = !cancelled && !past;
              return (
                <li className="card p-5" key={booking.id}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-slate-900">
                          <Link
                            className="hover:text-brand-700"
                            to={`/events/${booking.event.id}`}
                          >
                            {booking.event.name}
                          </Link>
                        </h2>
                        <span
                          className={`badge ${
                            cancelled
                              ? "bg-slate-100 text-slate-600"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {cancelled ? "Cancelled" : "Confirmed"}
                        </span>
                      </div>
                      <dl className="mt-2 grid gap-1 text-sm text-slate-600 sm:grid-cols-2">
                        <div>
                          <dt className="inline font-medium text-slate-700">When: </dt>
                          <dd className="inline">{formatDateTime(booking.event.starts_at)}</dd>
                        </div>
                        <div>
                          <dt className="inline font-medium text-slate-700">Venue: </dt>
                          <dd className="inline">{booking.event.venue}</dd>
                        </div>
                        <div>
                          <dt className="inline font-medium text-slate-700">Tickets: </dt>
                          <dd className="inline">{booking.ticket_count}</dd>
                        </div>
                        <div>
                          <dt className="inline font-medium text-slate-700">Total: </dt>
                          <dd className="inline">{formatPrice(booking.total_price)}</dd>
                        </div>
                        <div>
                          <dt className="inline font-medium text-slate-700">Booked: </dt>
                          <dd className="inline">{formatDateTime(booking.booked_at)}</dd>
                        </div>
                        {booking.cancelled_at && (
                          <div>
                            <dt className="inline font-medium text-slate-700">Cancelled: </dt>
                            <dd className="inline">{formatDateTime(booking.cancelled_at)}</dd>
                          </div>
                        )}
                      </dl>
                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-2">
                      {canCancel ? (
                        <button
                          className="btn btn-danger"
                          disabled={cancellingId === booking.id}
                          onClick={() => handleCancel(booking)}
                          type="button"
                        >
                          {cancellingId === booking.id ? "Cancelling…" : "Cancel booking"}
                        </button>
                      ) : (
                        <p className="text-sm text-slate-500">
                          {cancelled
                            ? "This booking is already cancelled."
                            : "Cancellation is closed because the event has started."}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
