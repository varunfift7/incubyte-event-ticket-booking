import {
  CalendarDays,
  DollarSign,
  Edit3,
  ExternalLink,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Ticket,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { getErrorMessage } from "../api/client";
import {
  addSeats,
  createEvent,
  deleteEvent,
  listAdminEvents,
  updateEvent,
} from "../api/events";
import ConfirmDialog from "../components/ConfirmDialog";
import { FadeIn } from "../components/MotionPrimitives";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import { formatDateTime, formatMoney, isEventPast, toDateTimeLocal } from "../utils/format";

const CATEGORY_SUGGESTIONS = ["Music", "Conference", "Tech", "Sports", "Theater", "Workshop"];

const EMPTY_FORM = {
  code: "",
  name: "",
  venue: "",
  category: "",
  starts_at: "",
  ticket_price: "",
  available_seats: "",
};

function validateForm(form, { editingPastUnchangedStartsAt = false } = {}) {
  if (!form.code.trim()) return "Event code is required.";
  if (!form.name.trim()) return "Event name is required.";
  if (!form.venue.trim()) return "Venue is required.";
  if (!form.category.trim()) return "Category is required.";
  if (!form.starts_at) return "Start date and time is required.";
  if (!editingPastUnchangedStartsAt && new Date(form.starts_at).getTime() <= Date.now()) {
    return "Start date and time must be in the future.";
  }
  if (form.ticket_price === "" || Number(form.ticket_price) < 0) {
    return "Ticket price must be zero or greater.";
  }
  const seats = Number(form.available_seats);
  if (form.available_seats === "" || !Number.isInteger(seats) || seats < 0) {
    return "Available seats must be a whole number of zero or greater.";
  }
  return "";
}

export default function AdminPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editingOriginalStartsAt, setEditingOriginalStartsAt] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [seatAdditions, setSeatAdditions] = useState({});
  const [busyEventId, setBusyEventId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const codeInputRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setLoadError("");
    listAdminEvents({ limit: 100, offset: 0 }, controller.signal)
      .then((data) => {
        if (active) {
          setEvents(data);
        }
      })
      .catch((requestError) => {
        if (active && requestError.code !== "ERR_CANCELED") {
          setLoadError(getErrorMessage(requestError, "Unable to load events."));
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

  const metrics = useMemo(() => {
    const upcomingCount = events.filter((event) => !isEventPast(event.starts_at)).length;
    const totalSeats = events
      .filter((event) => !isEventPast(event.starts_at))
      .reduce((sum, event) => sum + Number(event.available_seats || 0), 0);
    const totalSold = events.reduce((sum, event) => sum + Number(event.tickets_sold || 0), 0);
    const totalRevenue = events.reduce((sum, event) => sum + Number(event.revenue || 0), 0);
    return {
      totalEvents: events.length,
      upcomingCount,
      totalSeats,
      totalSold,
      totalRevenue,
    };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return events.filter((event) => {
      const past = isEventPast(event.starts_at);
      if (statusFilter === "upcoming" && past) return false;
      if (statusFilter === "past" && !past) return false;
      if (!query) return true;
      return (
        event.name.toLowerCase().includes(query) ||
        event.code.toLowerCase().includes(query) ||
        event.venue.toLowerCase().includes(query) ||
        event.category.toLowerCase().includes(query)
      );
    });
  }, [events, searchTerm, statusFilter]);

  function handleFormChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setEditingOriginalStartsAt("");
    setFormError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setActionError("");

    const unchangedPastStart =
      Boolean(editingId) &&
      form.starts_at === editingOriginalStartsAt &&
      new Date(form.starts_at).getTime() <= Date.now();

    const validationError = validateForm(form, {
      editingPastUnchangedStartsAt: unchangedPastStart,
    });
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setFormError("");
    setSubmitting(true);
    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      ticket_price: Number(form.ticket_price),
      available_seats: Number(form.available_seats),
    };
    if (!unchangedPastStart) {
      payload.starts_at = new Date(form.starts_at).toISOString();
    }

    try {
      if (editingId) {
        const updated = await updateEvent(editingId, payload);
        setMessage(`Event "${updated.name}" updated.`);
      } else {
        const created = await createEvent(payload);
        setMessage(`Event "${created.name}" created.`);
      }
      resetForm();
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, "Unable to save the event."));
    } finally {
      setSubmitting(false);
    }
  }

  function handleEdit(event) {
    const localDate = toDateTimeLocal(event.starts_at);
    setEditingId(event.id);
    setEditingOriginalStartsAt(localDate);
    setForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: localDate,
      ticket_price: String(event.ticket_price),
      available_seats: String(event.available_seats),
    });
    setFormError("");
    setMessage("");
    setActionError("");
    codeInputRef.current?.focus();
    codeInputRef.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }
    const target = deleteTarget;
    setMessage("");
    setActionError("");
    setBusyEventId(target.id);
    try {
      await deleteEvent(target.id);
      setEvents((current) => current.filter((item) => item.id !== target.id));
      setMessage(`Event "${target.name}" deleted.`);
      if (editingId === target.id) {
        resetForm();
      }
      setDeleteTarget(null);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, "Unable to delete the event."));
      setDeleteTarget(null);
    } finally {
      setBusyEventId(null);
    }
  }

  async function handleAddSeats(event, overrideSeats) {
    const rawValue = overrideSeats ?? seatAdditions[event.id] ?? "1";
    const seats = Number(rawValue);
    if (!Number.isInteger(seats) || seats < 1) {
      setActionError("Seats to add must be a whole number of at least 1.");
      return;
    }

    setMessage("");
    setActionError("");
    setBusyEventId(event.id);
    try {
      const updated = await addSeats(event.id, seats);
      setEvents((current) =>
        current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
      );
      setSeatAdditions((current) => ({ ...current, [event.id]: "1" }));
      setMessage(`Added ${seats} seat${seats === 1 ? "" : "s"} to "${updated.name}".`);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, "Unable to add seats."));
    } finally {
      setBusyEventId(null);
    }
  }

  return (
    <section className="space-y-8">
      <FadeIn>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="badge bg-violet-100 text-violet-800">
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
              Admin console
            </span>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Admin dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create and edit events, replenish seats, monitor ticket sales, and safeguard booking
              history.
            </p>
          </div>
          <Link className="btn btn-secondary btn-sm self-start sm:self-auto" to="/events">
            View public catalog
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </FadeIn>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total events
            </span>
            <CalendarDays aria-hidden="true" className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{metrics.totalEvents}</p>
          <p className="mt-0.5 text-xs text-slate-500">{metrics.upcomingCount} upcoming</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Available seats
            </span>
            <Users aria-hidden="true" className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{metrics.totalSeats}</p>
          <p className="mt-0.5 text-xs text-slate-500">Across upcoming events</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tickets sold
            </span>
            <Ticket aria-hidden="true" className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{metrics.totalSold}</p>
          <p className="mt-0.5 text-xs text-slate-500">Confirmed reservations</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Confirmed revenue
            </span>
            <DollarSign aria-hidden="true" className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatMoney(metrics.totalRevenue)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">At booking-time prices</p>
        </div>
      </div>

      {(message || actionError) && (
        <div className="space-y-3">
          {message && <StatusMessage tone="success">{message}</StatusMessage>}
          {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
        </div>
      )}

      <form
        aria-labelledby="event-form-heading"
        className="card p-6 sm:p-7"
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900" id="event-form-heading">
              {editingId ? `Edit event #${editingId}` : "Create a new event"}
            </h2>
            <p className="text-xs text-slate-500">
              {editingId
                ? "Update fields below and save your changes."
                : "Event codes are automatically normalized to uppercase."}
            </p>
          </div>
          {editingId && (
            <button className="btn btn-secondary btn-sm" onClick={resetForm} type="button">
              Cancel edit
            </button>
          )}
        </div>

        {formError && (
          <div className="mt-4">
            <StatusMessage tone="error">{formError}</StatusMessage>
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label" htmlFor="admin-code">
              Event code
            </label>
            <input
              className="input font-mono uppercase"
              id="admin-code"
              maxLength={50}
              name="code"
              onChange={handleFormChange}
              placeholder="EVT-100"
              ref={codeInputRef}
              required
              type="text"
              value={form.code}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="admin-name">
              Event name
            </label>
            <input
              className="input"
              id="admin-name"
              maxLength={255}
              name="name"
              onChange={handleFormChange}
              placeholder="Summer Music Night"
              required
              type="text"
              value={form.name}
            />
          </div>

          <div>
            <label className="label" htmlFor="admin-category">
              Category
            </label>
            <input
              className="input"
              id="admin-category"
              list="admin-category-options"
              maxLength={100}
              name="category"
              onChange={handleFormChange}
              placeholder="Music, Tech…"
              required
              type="text"
              value={form.category}
            />
            <datalist id="admin-category-options">
              {CATEGORY_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="admin-venue">
              Venue
            </label>
            <input
              className="input"
              id="admin-venue"
              maxLength={255}
              name="venue"
              onChange={handleFormChange}
              placeholder="Grand Convention Center"
              required
              type="text"
              value={form.venue}
            />
          </div>

          <div>
            <label className="label" htmlFor="admin-starts-at">
              Starts at
            </label>
            <input
              className="input"
              id="admin-starts-at"
              name="starts_at"
              onChange={handleFormChange}
              required
              type="datetime-local"
              value={form.starts_at}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="admin-price">
                Ticket price
              </label>
              <input
                className="input"
                id="admin-price"
                min="0"
                name="ticket_price"
                onChange={handleFormChange}
                placeholder="0.00"
                required
                step="0.01"
                type="number"
                value={form.ticket_price}
              />
            </div>

            <div>
              <label className="label" htmlFor="admin-seats">
                Available seats
              </label>
              <input
                className="input"
                id="admin-seats"
                min="0"
                name="available_seats"
                onChange={handleFormChange}
                placeholder="100"
                required
                step="1"
                type="number"
                value={form.available_seats}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" disabled={submitting} type="submit">
            <Plus aria-hidden="true" className="h-4 w-4" />
            {submitting ? "Saving…" : editingId ? "Save changes" : "Create event"}
          </button>
          {editingId && (
            <button className="btn btn-secondary" onClick={resetForm} type="button">
              Cancel edit
            </button>
          )}
        </div>
      </form>

      <section aria-labelledby="event-table-heading" className="card overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900" id="event-table-heading">
              Event inventory
            </h2>
            <p className="text-xs text-slate-500">
              Manage seats, edit details, or remove unused events.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                aria-label="Filter admin events"
                className="input w-full py-2 pl-9 sm:w-64"
                onChange={(changeEvent) => setSearchTerm(changeEvent.target.value)}
                placeholder="Filter by name, code, venue…"
                type="search"
                value={searchTerm}
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {[
                { key: "all", label: "All" },
                { key: "upcoming", label: "Upcoming" },
                { key: "past", label: "Past" },
              ].map((tab) => (
                <button
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    statusFilter === tab.key
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  type="button"
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6">
          {loading && <Spinner label="Loading events…" />}

          {!loading && loadError && (
            <div className="space-y-3">
              <StatusMessage tone="error">{loadError}</StatusMessage>
              <button
                className="btn btn-secondary"
                onClick={() => setReloadKey((key) => key + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !loadError && events.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-600">
              No events yet. Create your first event above.
            </p>
          )}

          {!loading && !loadError && events.length > 0 && filteredEvents.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-600">
              No events match your current filter.
            </p>
          )}

          {!loading && !loadError && filteredEvents.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
                <caption className="sr-only">Events and admin inventory actions</caption>
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-4" scope="col">
                      Event
                    </th>
                    <th className="py-3 pr-4" scope="col">
                      When
                    </th>
                    <th className="py-3 pr-4" scope="col">
                      Price
                    </th>
                    <th className="py-3 pr-4" scope="col">
                      Seats
                    </th>
                    <th className="py-3 pr-4" scope="col">
                      Sales
                    </th>
                    <th className="py-3 pr-4" scope="col">
                      Add seats
                    </th>
                    <th className="py-3 text-right" scope="col">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEvents.map((event) => {
                    const past = isEventPast(event.starts_at);
                    const soldOut = event.available_seats === 0;
                    const hasBookings = Number(event.total_bookings_count || 0) > 0;
                    return (
                      <tr
                        className="align-middle transition-colors hover:bg-slate-50/70"
                        key={event.id}
                      >
                        <td className="py-4 pr-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900">{event.name}</span>
                            {past && (
                              <span className="badge bg-slate-100 text-slate-600">Past</span>
                            )}
                            {!past && soldOut && (
                              <span className="badge bg-rose-100 text-rose-700">Sold out</span>
                            )}
                            {hasBookings && (
                              <span
                                className="badge bg-amber-50 text-amber-800 ring-1 ring-amber-200/80"
                                title="Event has booking history and cannot be deleted"
                              >
                                <Lock aria-hidden="true" className="h-3 w-3" />
                                Has bookings
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            <span className="font-mono font-semibold text-slate-600">
                              {event.code}
                            </span>{" "}
                            · {event.category} · {event.venue}
                          </div>
                        </td>
                        <td className="py-4 pr-4 text-slate-700">
                          {formatDateTime(event.starts_at)}
                        </td>
                        <td className="py-4 pr-4 font-semibold text-slate-900">
                          {formatMoney(event.ticket_price)}
                        </td>
                        <td className="py-4 pr-4">
                          <span
                            className={`font-bold ${
                              soldOut ? "text-rose-600" : "text-slate-900"
                            }`}
                          >
                            {event.available_seats}
                          </span>
                        </td>
                        <td className="py-4 pr-4 text-xs text-slate-600">
                          <div className="font-semibold text-slate-900">
                            {event.tickets_sold ?? 0} sold
                          </div>
                          <div>{formatMoney(event.revenue ?? 0)}</div>
                        </td>
                        <td className="py-4 pr-4">
                          <div className="flex items-center gap-1.5">
                            <input
                              aria-label={`Seats to add for ${event.name}`}
                              className="input w-20 py-1.5 text-center"
                              min="1"
                              onChange={(changeEvent) =>
                                setSeatAdditions((current) => ({
                                  ...current,
                                  [event.id]: changeEvent.target.value,
                                }))
                              }
                              step="1"
                              type="number"
                              value={seatAdditions[event.id] ?? "1"}
                            />
                            <button
                              className="btn btn-secondary btn-sm"
                              disabled={busyEventId === event.id}
                              onClick={() => handleAddSeats(event)}
                              type="button"
                            >
                              Add
                            </button>
                            <button
                              aria-label={`Add 10 seats to ${event.name}`}
                              className="btn btn-ghost btn-sm px-2 text-xs font-semibold text-brand-700"
                              disabled={busyEventId === event.id}
                              onClick={() => handleAddSeats(event, 10)}
                              type="button"
                            >
                              +10
                            </button>
                          </div>
                        </td>
                        <td className="py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleEdit(event)}
                              type="button"
                            >
                              <Edit3 aria-hidden="true" className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              disabled={busyEventId === event.id}
                              onClick={() => setDeleteTarget(event)}
                              type="button"
                            >
                              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        busy={Boolean(busyEventId)}
        cancelLabel="Keep event"
        confirmLabel="Confirm delete"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}" (${deleteTarget.code})? This permanently removes the event if it has no booking history.`
            : ""
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        open={Boolean(deleteTarget)}
        title="Delete this event?"
        tone="danger"
      />
    </section>
  );
}
