import { useEffect, useState } from "react";

import { getErrorMessage } from "../api/client";
import { searchEvents } from "../api/events";
import EventCard from "../components/EventCard";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";

const PAGE_SIZE = 12;
const EMPTY_FILTERS = {
  q: "",
  category: "",
  date_from: "",
  date_to: "",
  min_price: "",
  max_price: "",
};

function toApiFilters(filters) {
  return {
    ...filters,
    date_from: filters.date_from ? new Date(filters.date_from).toISOString() : "",
    date_to: filters.date_to ? new Date(filters.date_to).toISOString() : "",
  };
}

export default function EventsPage() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [offset, setOffset] = useState(0);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setError("");
    searchEvents({ ...toApiFilters(appliedFilters), limit: PAGE_SIZE, offset }, controller.signal)
      .then((data) => {
        if (active) {
          setEvents(data);
        }
      })
      .catch((requestError) => {
        if (active && requestError.code !== "ERR_CANCELED") {
          setError(getErrorMessage(requestError, "Unable to load events."));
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
  }, [appliedFilters, offset, reloadKey]);

  function handleFilterChange(event) {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function handleSearch(event) {
    event.preventDefault();
    setOffset(0);
    setAppliedFilters(filters);
  }

  function handleReset() {
    setFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setOffset(0);
  }

  return (
    <section>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upcoming events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search by name, venue, category, date, or price.
          </p>
        </div>
      </div>

      <form
        aria-label="Event filters"
        className="card mt-6 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-6"
        onSubmit={handleSearch}
      >
        <div className="sm:col-span-2">
          <label className="label" htmlFor="filter-q">
            Search
          </label>
          <input
            className="input"
            id="filter-q"
            maxLength={100}
            name="q"
            onChange={handleFilterChange}
            placeholder="Name, code, venue, category"
            type="search"
            value={filters.q}
          />
        </div>

        <div>
          <label className="label" htmlFor="filter-category">
            Category
          </label>
          <input
            className="input"
            id="filter-category"
            maxLength={100}
            name="category"
            onChange={handleFilterChange}
            type="text"
            value={filters.category}
          />
        </div>

        <div>
          <label className="label" htmlFor="filter-from">
            From
          </label>
          <input
            className="input"
            id="filter-from"
            name="date_from"
            onChange={handleFilterChange}
            type="datetime-local"
            value={filters.date_from}
          />
        </div>

        <div>
          <label className="label" htmlFor="filter-to">
            To
          </label>
          <input
            className="input"
            id="filter-to"
            name="date_to"
            onChange={handleFilterChange}
            type="datetime-local"
            value={filters.date_to}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="filter-min-price">
              Min price
            </label>
            <input
              className="input"
              id="filter-min-price"
              min="0"
              name="min_price"
              onChange={handleFilterChange}
              step="0.01"
              type="number"
              value={filters.min_price}
            />
          </div>
          <div>
            <label className="label" htmlFor="filter-max-price">
              Max price
            </label>
            <input
              className="input"
              id="filter-max-price"
              min="0"
              name="max_price"
              onChange={handleFilterChange}
              step="0.01"
              type="number"
              value={filters.max_price}
            />
          </div>
        </div>

        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-6">
          <button className="btn btn-primary" type="submit">
            Apply filters
          </button>
          <button className="btn btn-secondary" onClick={handleReset} type="button">
            Reset
          </button>
        </div>
      </form>

      <div className="mt-6">
        {loading && <Spinner label="Loading events…" />}

        {!loading && error && (
          <div className="space-y-3">
            <StatusMessage tone="error">{error}</StatusMessage>
            <button
              className="btn btn-secondary"
              onClick={() => setReloadKey((key) => key + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && events.length === 0 && (
          <StatusMessage tone="info">
            No upcoming events match your filters. Try widening your search.
          </StatusMessage>
        )}

        {!loading && !error && events.length > 0 && (
          <>
            <p aria-live="polite" className="mb-3 text-sm text-slate-600">
              Showing {events.length} event{events.length === 1 ? "" : "s"}.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard event={event} key={event.id} />
              ))}
            </div>
          </>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            className="btn btn-secondary"
            disabled={offset === 0 || loading}
            onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
            type="button"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600">Page starting at {offset + 1}</span>
          <button
            className="btn btn-secondary"
            disabled={loading || events.length < PAGE_SIZE}
            onClick={() => setOffset((current) => current + PAGE_SIZE)}
            type="button"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
