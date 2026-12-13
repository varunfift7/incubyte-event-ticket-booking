import { useEffect, useState } from "react";

import { getErrorMessage } from "../api/client";
import {
  addSeats,
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
} from "../api/events";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import { formatDateTime, formatPrice, toDateTimeLocal } from "../utils/format";

const EMPTY_FORM = {
  code: "",
  name: "",
  venue: "",
  category: "",
  starts_at: "",
  ticket_price: "",
  available_seats: "",
};

function validateForm(form) {
  if (!form.code.trim()) return "Event code is required.";
  if (!form.name.trim()) return "Event name is required.";
  if (!form.venue.trim()) return "Venue is required.";
  if (!form.category.trim()) return "Category is required.";
  if (!form.starts_at) return "Start date and time is required.";
  if (new Date(form.starts_at).getTime() <= Date.now()) {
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
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [seatAdditions, setSeatAdditions] = useState({});
  const [busyEventId, setBusyEventId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setLoadError("");
    listEvents({ limit: 100, offset: 0 }, controller.signal)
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

  function handleFormChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setActionError("");
    const validationError = validateForm(form);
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
      starts_at: new Date(form.starts_at).toISOString(),
      ticket_price: Number(form.ticket_price),
      available_seats: Number(form.available_seats),
    };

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
    setEditingId(event.id);
    setForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: toDateTimeLocal(event.starts_at),
      ticket_price: String(event.ticket_price),
      available_seats: String(event.available_seats),
    });
    setFormError("");
    setMessage("");
    setActionError("");
  }

  async function handleDelete(event) {
    if (!window.confirm(`Delete "${event.name}"? This cannot be undone.`)) {
      return;
    }

    setMessage("");
    setActionError("");
    setBusyEventId(event.id);
    try {
      await deleteEvent(event.id);
      setEvents((current) => current.filter((item) => item.id !== event.id));
      setMessage(`Event "${event.name}" deleted.`);
      if (editingId === event.id) {
        resetForm();
      }
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, "Unable to delete the event."));
    } finally {
      setBusyEventId(null);
    }
  }

  async function handleAddSeats(event) {
    const rawValue = seatAdditions[event.id] ?? "1";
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
      setEvents((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setSeatAdditions((current) => ({ ...current, [event.id]: "1" }));
      setMessage(`Added ${seats} seat${seats === 1 ? "" : "s"} to "${updated.name}".`);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError, "Unable to add seats."));
    } finally {
      setBusyEventId(null);
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Admin dashboard</h1>
      <p className="mt-1 text-sm text-slate-600">
        Create and edit events, manage inventory, and delete events without booking history.
      </p>

      <div className="mt-4 space-y-3">
        {message && <StatusMessage tone="success">{message}</StatusMessage>}
        {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
      </div>

      <form
        aria-labelledby="event-form-heading"
        className="card mt-6 p-6"
        onSubmit={handleSubmit}
        noValidate
      >
        <h2 className="text-lg font-semibold text-slate-900" id="event-form-heading">
          {editingId ? `Edit event #${editingId}` : "Create a new event"}
        </h2>

        <div className="mt-4 space-y-3">
          {formError && <StatusMessage tone="error">{formError}</StatusMessage>}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="admin-code">
              Event code
            </label>
            <input
              className="input"
              id="admin-code"
              maxLength={50}
              name="code"
              onChange={handleFormChange}
              placeholder="EVT-100"
              required
              type="text"
              value={form.code}
            />
          </div>

          <div>
            <label className="label" htmlFor="admin-name">
              Event name
            </label>
            <input
              className="input"
              id="admin-name"
              maxLength={255}
              name="name"
              onChange={handleFormChange}
              required
              type="text"
              value={form.name}
            />
          </div>

          <div>
            <label className="label" htmlFor="admin-venue">
              Venue
            </label>
            <input
              className="input"
              id="admin-venue"
              maxLength={255}
              name="venue"
              onChange={handleFormChange}
              required
              type="text"
              value={form.venue}
            />
          </div>

          <div>
            <label className="label" htmlFor="admin-category">
              Category
            </label>
            <input
              className="input"
              id="admin-category"
              maxLength={100}
              name="category"
              onChange={handleFormChange}
              required
              type="text"
              value={form.category}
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
              required
              step="1"
              type="number"
              value={form.available_seats}
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={submitting} type="submit">
            {submitting ? "Saving…" : editingId ? "Save changes" : "Create event"}
          </button>
          {editingId && (
            <button className="btn btn-secondary" onClick={resetForm} type="button">
              Cancel edit
            </button>
          )}
        </div>
      </form>

      <section className="mt-8" aria-labelledby="event-table-heading">
        <h2 className="text-lg font-semibold text-slate-900" id="event-table-heading">
          Upcoming events
        </h2>

        {loading && <Spinner label="Loading events…" />}

        {!loading && loadError && (
          <div className="mt-3 space-y-3">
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
          <p className="mt-3 text-sm text-slate-600">No upcoming events yet.</p>
        )}

        {!loading && !loadError && events.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
              <caption className="sr-only">Upcoming events and admin actions</caption>
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 pr-3 font-semibold" scope="col">
                    Event
                  </th>
                  <th className="py-2 pr-3 font-semibold" scope="col">
                    When
                  </th>
                  <th className="py-2 pr-3 font-semibold" scope="col">
                    Price
                  </th>
                  <th className="py-2 pr-3 font-semibold" scope="col">
                    Seats
                  </th>
                  <th className="py-2 pr-3 font-semibold" scope="col">
                    Add seats
                  </th>
                  <th className="py-2 font-semibold" scope="col">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr className="border-b border-slate-100 align-top" key={event.id}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900">{event.name}</div>
                      <div className="text-xs text-slate-500">
                        {event.code} · {event.category} · {event.venue}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-700">{formatDateTime(event.starts_at)}</td>
                    <td className="py-3 pr-3 text-slate-700">{formatPrice(event.ticket_price)}</td>
                    <td className="py-3 pr-3 text-slate-700">{event.available_seats}</td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <input
                          aria-label={`Seats to add for ${event.name}`}
                          className="input w-20"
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
                      </div>
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleEdit(event)}
                          type="button"
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          disabled={busyEventId === event.id}
                          onClick={() => handleDelete(event)}
                          type="button"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
