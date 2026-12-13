import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Smartphone,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { bookTickets } from "../api/bookings";
import { getErrorMessage } from "../api/client";
import { getEvent } from "../api/events";
import { useAuth } from "../auth/AuthContext";
import { BrandStarburst } from "../components/Layout";
import { FadeIn } from "../components/MotionPrimitives";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import TicketPassModal from "../components/TicketPassModal";
import { getCategoryTheme } from "../utils/categoryTheme";
import { formatDateParts, formatDateTime, formatMoney, isEventPast } from "../utils/format";

const SLOT_ROWS = ["A", "B", "C", "D"];
const SLOTS_PER_ROW = 6;
const ALL_SLOT_IDS = SLOT_ROWS.flatMap((row) =>
  Array.from({ length: SLOTS_PER_ROW }, (_, i) => `${row}${i + 1}`),
);

const PAYMENT_METHODS = [
  { id: "card", label: "Credit / Debit Card", subtitle: "Visa, Mastercard, RuPay", Icon: CreditCard },
  { id: "upi", label: "UPI / Instant Pay", subtitle: "GPay, PhonePe, BHIM", Icon: Smartphone },
  { id: "wallet", label: "Wallet / NetBanking", subtitle: "Instant bank checkout", Icon: Wallet },
];

export default function EventDetailPage() {
  const { eventId } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [tickets, setTickets] = useState("1");
  const [selectedSlots, setSelectedSlots] = useState(["A1"]);
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [booking, setBooking] = useState(null);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [showPassModal, setShowPassModal] = useState(false);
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
          const initialCount = data.available_seats > 0 ? 1 : 0;
          setTickets(String(initialCount));
          setSelectedSlots(initialCount > 0 ? ["A1"] : []);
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

  const visualOpenCount = useMemo(() => {
    if (!event) return 0;
    return Math.min(ALL_SLOT_IDS.length, Math.max(0, event.available_seats));
  }, [event]);

  function syncSlotsToQuantity(count) {
    if (count <= 0) {
      setSelectedSlots([]);
      return;
    }
    const openSlots = ALL_SLOT_IDS.slice(0, visualOpenCount);
    setSelectedSlots(openSlots.slice(0, Math.min(count, openSlots.length)));
  }

  function handleQuantityInput(value) {
    setTickets(value);
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed >= 1) {
      syncSlotsToQuantity(parsed);
    }
  }

  function adjustTickets(delta) {
    const current = Number(tickets) || 1;
    const next = Math.min(event.available_seats, Math.max(1, current + delta));
    setTickets(String(next));
    syncSlotsToQuantity(next);
  }

  function toggleSlot(slotId) {
    setSelectedSlots((current) => {
      const exists = current.includes(slotId);
      const next = exists ? current.filter((id) => id !== slotId) : [...current, slotId];
      if (next.length > 0) {
        setTickets(String(next.length));
      }
      return next;
    });
  }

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
      setBookedSlots(
        selectedSlots.length === quantity
          ? selectedSlots
          : ALL_SLOT_IDS.slice(0, Math.min(quantity, ALL_SLOT_IDS.length)),
      );
      setBooking(created);
      setEvent(created.event);
      const nextSeats = created.event.available_seats;
      setTickets(nextSeats > 0 ? "1" : "0");
      setSelectedSlots(nextSeats > 0 ? ["A1"] : []);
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
  const isFree = Number(event.ticket_price) === 0;
  const theme = getCategoryTheme(event.category, event.id);
  const CategoryIcon = theme.icon;
  const dateParts = formatDateParts(event.starts_at);
  const parsedTickets = Number(tickets);
  const validQuantity = Number.isInteger(parsedTickets) && parsedTickets > 0 ? parsedTickets : 0;
  const estimatedTotal = Number(event.ticket_price) * validQuantity;
  const quickAmounts = [1, 2, 4].filter((count) => count <= event.available_seats);
  const selectedPaymentLabel = isFree
    ? "Free Admission Pass"
    : PAYMENT_METHODS.find((m) => m.id === paymentMethod)?.label ?? "Credit / Debit Card";

  return (
    <FadeIn className="space-y-6">
      <div>
        <Link
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400 transition hover:text-brand-400"
          to="/events"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to events
        </Link>
      </div>

      <section className="grid gap-6 lg:grid-cols-[1.75fr_1.05fr] lg:items-start">
        <div className="space-y-6">
          <article className="card overflow-hidden">
            <div className="relative min-h-[240px] overflow-hidden bg-obsidian-950">
              <img
                alt={event.name}
                className="absolute inset-0 h-full w-full object-cover"
                src={theme.image}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/55 to-black/40"
              />

              <div className="relative flex min-h-[240px] flex-col justify-between p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-obsidian-950/85 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur-xs">
                      <CategoryIcon aria-hidden="true" className="h-3.5 w-3.5 text-brand-400" />
                      {event.category}
                    </span>
                    <span className="rounded-md bg-black/60 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-200">
                      {event.code}
                    </span>
                    {past && (
                      <span className="badge bg-zinc-800 text-zinc-200">Past event</span>
                    )}
                    {!past && soldOut && (
                      <span className="badge bg-rose-600 text-white">Sold out</span>
                    )}
                    {!past && !soldOut && event.available_seats <= 5 && (
                      <span className="badge bg-brand-500 text-white">
                        Only {event.available_seats} left
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col items-center rounded-xl border border-white/15 bg-obsidian-950/90 px-4 py-2 text-center backdrop-blur-md">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-400">
                      {dateParts.month}
                    </span>
                    <span className="font-display text-2xl font-extrabold leading-tight text-white">
                      {dateParts.day}
                    </span>
                    <span className="text-[11px] font-medium text-zinc-400">{dateParts.time}</span>
                  </div>
                </div>

                <div className="mt-6 flex items-end justify-between gap-4">
                  <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
                    {event.name}
                  </h1>
                  <BrandStarburst className="hidden h-7 w-7 shrink-0 text-brand-500 sm:block" />
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-obsidian-900/90 p-4">
                  <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <Calendar aria-hidden="true" className="h-4 w-4 text-brand-400" />
                    Starts
                  </dt>
                  <dd className="mt-1.5 text-base font-semibold text-white">
                    {formatDateTime(event.starts_at)}
                  </dd>
                </div>

                <div className="rounded-xl border border-white/10 bg-obsidian-900/90 p-4">
                  <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <MapPin aria-hidden="true" className="h-4 w-4 text-brand-400" />
                    Venue
                  </dt>
                  <dd className="mt-1.5 text-base font-semibold text-white">{event.venue}</dd>
                </div>

                <div className="rounded-xl border border-white/10 bg-obsidian-900/90 p-4">
                  <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <Ticket aria-hidden="true" className="h-4 w-4 text-brand-400" />
                    Ticket price
                  </dt>
                  <dd className="mt-1.5 font-display text-xl font-extrabold text-white">
                    {formatMoney(event.ticket_price)}
                  </dd>
                </div>

                <div className="rounded-xl border border-white/10 bg-obsidian-900/90 p-4">
                  <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <Users aria-hidden="true" className="h-4 w-4 text-brand-400" />
                    Seats available
                  </dt>
                  <dd className="mt-1.5 flex items-baseline gap-2">
                    <span className="font-display text-xl font-extrabold text-white">
                      {event.available_seats}
                    </span>
                    <span className="text-xs font-medium text-zinc-400">
                      {soldOut ? "none remaining" : "ready to reserve"}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          </article>

          <section aria-labelledby="slots-heading" className="card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2
                  className="font-display text-base font-bold uppercase tracking-wider text-white"
                  id="slots-heading"
                >
                  Interactive booking slots
                </h2>
                <p className="text-xs text-zinc-400">
                  {bookingDisabled
                    ? "Slot selection is closed for this event."
                    : "Tap available slots to pick your preferred seats, or use the ticket counter."}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-obsidian-900 ring-1 ring-white/25" />
                  Open
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brand-500" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-zinc-800 opacity-45" />
                  Reserved
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-white/10 bg-obsidian-950/70 p-4">
              <div className="mb-4 rounded-md border border-brand-500/30 bg-brand-500/10 py-1.5 text-center font-display text-[10px] font-bold uppercase tracking-[0.28em] text-brand-300">
                Main Stage / Front View
              </div>

              <div className="grid grid-cols-6 gap-2">
                {ALL_SLOT_IDS.map((slotId, index) => {
                  const slotAvailable = !bookingDisabled && index < visualOpenCount;
                  const isSelected = slotAvailable && selectedSlots.includes(slotId);
                  return (
                    <button
                      aria-label={`Seat slot ${slotId}${slotAvailable ? "" : " unavailable"}`}
                      aria-pressed={isSelected}
                      className={`rounded-lg py-2 font-mono text-xs font-semibold transition ${
                        !slotAvailable
                          ? "cursor-not-allowed bg-zinc-800/60 text-zinc-600 line-through"
                          : isSelected
                            ? "bg-brand-500 text-white shadow-glow ring-1 ring-brand-300"
                            : "border border-white/15 bg-obsidian-850 text-zinc-200 hover:border-brand-400 hover:text-white"
                      }`}
                      disabled={!slotAvailable || !user || Boolean(booking)}
                      key={slotId}
                      onClick={() => toggleSlot(slotId)}
                      type="button"
                    >
                      {slotId}
                    </button>
                  );
                })}
              </div>

              {event.available_seats > ALL_SLOT_IDS.length && (
                <p className="mt-3 text-center text-[11px] text-zinc-400">
                  Showing front-section preview ({ALL_SLOT_IDS.length} of {event.available_seats}{" "}
                  total seats available)
                </p>
              )}
            </div>
          </section>
        </div>

        <aside className="card h-fit p-6 lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                Book tickets
              </h2>
              <p className="text-xs text-zinc-400">Instant confirmation · Real-time seats</p>
            </div>
            <span className="font-display text-lg font-extrabold text-brand-400">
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

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-4 text-sm">
                <div className="flex items-center gap-2 font-bold text-emerald-300">
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                  Digital pass ready
                </div>
                <dl className="mt-3 space-y-1.5 text-xs text-zinc-300">
                  <div className="flex justify-between">
                    <dt>Payment preference</dt>
                    <dd className="font-semibold text-white">{selectedPaymentLabel}</dd>
                  </div>
                  {bookedSlots.length > 0 && (
                    <div className="flex justify-between">
                      <dt>Slots</dt>
                      <dd className="font-mono font-semibold text-brand-300">
                        {bookedSlots.join(", ")}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt>Unit price snapshot</dt>
                    <dd className="font-semibold text-white">
                      {formatMoney(booking.unit_price)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Tickets</dt>
                    <dd className="font-semibold text-white">{booking.ticket_count}</dd>
                  </div>
                  <div className="flex justify-between border-t border-white/10 pt-1.5 text-sm font-bold text-white">
                    <dt>Total paid</dt>
                    <dd>{formatMoney(booking.total_price)}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  className="btn btn-primary w-full uppercase tracking-wider"
                  onClick={() => setShowPassModal(true)}
                  type="button"
                >
                  <QrCode aria-hidden="true" className="h-4 w-4" />
                  Open Digital Ticket Pass
                </button>
                <Link className="btn btn-secondary w-full" to="/bookings">
                  View my bookings
                </Link>
                {!bookingDisabled && (
                  <button
                    className="btn btn-ghost w-full text-xs"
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
                  className="font-semibold text-brand-400 hover:underline"
                  state={{ from: location.pathname }}
                  to="/login"
                >
                  Log in
                </Link>{" "}
                to book tickets for this event.
              </StatusMessage>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  className="btn btn-primary w-full text-xs uppercase tracking-wider"
                  state={{ from: location.pathname }}
                  to="/login"
                >
                  Log in
                </Link>
                <Link
                  className="btn btn-secondary w-full text-xs uppercase tracking-wider"
                  to="/register"
                >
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
                  <span className="text-xs font-medium text-zinc-400">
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
                    onChange={(eventObject) => handleQuantityInput(eventObject.target.value)}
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
                    <span className="text-xs text-zinc-400">Quick select:</span>
                    {quickAmounts.map((count) => (
                      <button
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          validQuantity === count
                            ? "bg-brand-500 text-white"
                            : "bg-obsidian-900 text-zinc-300 ring-1 ring-white/10 hover:bg-obsidian-800"
                        }`}
                        key={count}
                        onClick={() => handleQuantityInput(String(count))}
                        type="button"
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!isFree && (
                <div>
                  <span className="label">Payment method</span>
                  <div className="space-y-2" role="radiogroup" aria-label="Payment method">
                    {PAYMENT_METHODS.map(({ id, label, subtitle, Icon }) => {
                      const active = paymentMethod === id;
                      return (
                        <button
                          aria-checked={active}
                          className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                            active
                              ? "border-brand-500 bg-brand-500/15 text-white"
                              : "border-white/10 bg-obsidian-900/70 text-zinc-300 hover:border-white/25"
                          }`}
                          key={id}
                          onClick={() => setPaymentMethod(id)}
                          role="radio"
                          type="button"
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              active ? "bg-brand-500 text-white" : "bg-white/5 text-zinc-400"
                            }`}
                          >
                            <Icon aria-hidden="true" className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold">{label}</div>
                            <div className="text-[11px] text-zinc-400">{subtitle}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-500">
                    Demo checkout selector — no real card or bank charge is made.
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-white/10 bg-obsidian-900 p-4">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>
                    {validQuantity} × {formatMoney(event.ticket_price)}
                  </span>
                  <span>{formatMoney(estimatedTotal)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-sm">
                  <span className="font-semibold text-zinc-300">Estimated total</span>
                  <strong className="font-display text-lg font-extrabold text-white">
                    {formatMoney(estimatedTotal)}
                  </strong>
                </div>
              </div>

              <button
                className="btn btn-primary w-full py-3 text-xs uppercase tracking-widest"
                disabled={submitting}
                type="submit"
              >
                <Ticket aria-hidden="true" className="h-4 w-4" />
                {submitting ? "Booking…" : "Confirm booking"}
              </button>
            </form>
          )}
        </aside>
      </section>

      <TicketPassModal
        booking={booking}
        onClose={() => setShowPassModal(false)}
        open={showPassModal}
        paymentMethod={selectedPaymentLabel}
        slots={bookedSlots}
      />
    </FadeIn>
  );
}
