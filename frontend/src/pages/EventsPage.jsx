import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { getErrorMessage } from "../api/client";
import { searchEvents } from "../api/events";
import EventCard from "../components/EventCard";
import EventCardSkeleton from "../components/EventCardSkeleton";
import { FadeIn, StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";

const PAGE_SIZE = 12;
const QUICK_CATEGORIES = ["Music", "Conference", "Tech", "Sports", "Theater", "Workshop"];

const EMPTY_FILTERS = {
  q: "",
  category: "",
  venue: "",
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

function validateRanges(filters) {
  if (
    filters.date_from &&
    filters.date_to &&
    new Date(filters.date_from).getTime() > new Date(filters.date_to).getTime()
  ) {
    return "Start date cannot be after end date.";
  }
  if (
    filters.min_price !== "" &&
    filters.max_price !== "" &&
    Number(filters.min_price) > Number(filters.max_price)
  ) {
    return "Minimum price cannot exceed maximum price.";
  }
  return "";
}

export default function EventsPage() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [filterError, setFilterError] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [offset, setOffset] = useState(0);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const activeFilterCount = useMemo(
    () => Object.values(appliedFilters).filter((value) => String(value).trim() !== "").length,
    [appliedFilters],
  );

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
    setFilterError("");
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function handleSearch(event) {
    event.preventDefault();
    const rangeError = validateRanges(filters);
    if (rangeError) {
      setFilterError(rangeError);
      return;
    }
    setFilterError("");
    setOffset(0);
    setAppliedFilters(filters);
  }

  function handleQuickCategory(categoryName) {
    const nextCategory = appliedFilters.category === categoryName ? "" : categoryName;
    const nextFilters = { ...filters, category: nextCategory };
    setFilterError("");
    setFilters(nextFilters);
    setOffset(0);
    setAppliedFilters(nextFilters);
  }

  function handleReset() {
    setFilterError("");
    setFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setOffset(0);
  }

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const showPagination = offset > 0 || events.length >= PAGE_SIZE;

  return (
    <section className="space-y-8">
      <FadeIn>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-brand-900 to-violet-900 px-6 py-10 text-white shadow-elevated sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-violet-500/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 left-10 h-64 w-64 rounded-full bg-brand-400/20 blur-3xl"
          />

          <div className="relative max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-100 ring-1 ring-white/20 backdrop-blur-xs">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              Live inventory · Instant seat confirmation
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Upcoming events worth showing up for
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
              Explore concerts, conferences, workshops, and live shows. Filter by name, venue,
              category, date range, or ticket price and reserve seats in seconds.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Popular:
              </span>
              {QUICK_CATEGORIES.map((categoryName) => {
                const active = appliedFilters.category.toLowerCase() === categoryName.toLowerCase();
                return (
                  <button
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? "bg-white text-brand-800 shadow-sm"
                        : "bg-white/10 text-white hover:bg-white/20"
                    }`}
                    key={categoryName}
                    onClick={() => handleQuickCategory(categoryName)}
                    type="button"
                  >
                    {categoryName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </FadeIn>

      <form
        aria-label="Event filters"
        className="card p-5 sm:p-6"
        onSubmit={handleSearch}
      >
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="label" htmlFor="filter-q">
              Search
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                className="input pl-10"
                id="filter-q"
                maxLength={100}
                name="q"
                onChange={handleFilterChange}
                placeholder="Name, code, venue, or category"
                type="search"
                value={filters.q}
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="label" htmlFor="filter-category">
              Category
            </label>
            <div className="relative">
              <Tag
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                className="input pl-10"
                id="filter-category"
                maxLength={100}
                name="category"
                onChange={handleFilterChange}
                placeholder="e.g. Music, Tech"
                type="text"
                value={filters.category}
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="label" htmlFor="filter-venue">
              Venue
            </label>
            <input
              className="input"
              id="filter-venue"
              maxLength={255}
              name="venue"
              onChange={handleFilterChange}
              placeholder="City Hall, Grand Arena…"
              type="text"
              value={filters.venue}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            aria-expanded={showAdvanced}
            className="btn btn-ghost btn-sm text-slate-600"
            onClick={() => setShowAdvanced((open) => !open)}
            type="button"
          >
            <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
            {showAdvanced ? "Hide date & price filters" : "Date & price filters"}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {activeFilterCount > 0 && (
              <span className="badge bg-brand-50 text-brand-700">
                <Filter aria-hidden="true" className="h-3 w-3" />
                {activeFilterCount} active
              </span>
            )}
            <button className="btn btn-secondary btn-sm" onClick={handleReset} type="button">
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              Reset
            </button>
            <button className="btn btn-primary btn-sm px-4 py-2 text-sm" type="submit">
              Apply filters
            </button>
          </div>
        </div>

        <div
          className={`grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4 ${
            showAdvanced ? "" : "hidden"
          }`}
        >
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
              placeholder="0.00"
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
              placeholder="Any"
              step="0.01"
              type="number"
              value={filters.max_price}
            />
          </div>
        </div>

        {filterError && (
          <div className="mt-4">
            <StatusMessage tone="error">{filterError}</StatusMessage>
          </div>
        )}
      </form>

      <div>
        {loading && (
          <div className="space-y-4">
            <Spinner label="Loading upcoming events…" />
            <EventCardSkeleton count={6} />
          </div>
        )}

        {!loading && error && (
          <div className="card space-y-4 p-6">
            <StatusMessage tone="error">{error}</StatusMessage>
            <div>
              <button
                className="btn btn-secondary"
                onClick={() => setReloadKey((key) => key + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {!loading && !error && events.length === 0 && (
          <div className="card flex flex-col items-center px-6 py-14 text-center">
            <span
              aria-hidden="true"
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"
            >
              <CalendarRange className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-slate-900">No upcoming events found</h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-600">
              No upcoming events match your filters. Try widening your search or clearing active
              filters.
            </p>
            {activeFilterCount > 0 && (
              <button className="btn btn-secondary mt-5" onClick={handleReset} type="button">
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                Clear all filters
              </button>
            )}
          </div>
        )}

        {!loading && !error && events.length > 0 && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p aria-live="polite" className="text-sm font-medium text-slate-600">
                Showing <span className="font-bold text-slate-900">{events.length}</span> upcoming
                event{events.length === 1 ? "" : "s"}
              </p>
              {showPagination && (
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Page {currentPage}
                </span>
              )}
            </div>

            <StaggerGrid className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <StaggerItem className="h-full" key={event.id}>
                  <EventCard event={event} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          </>
        )}

        {showPagination && !loading && (
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-200 pt-6">
            <button
              className="btn btn-secondary"
              disabled={offset === 0 || loading}
              onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
              type="button"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              Previous
            </button>
            <span className="text-sm font-medium text-slate-600">
              Page {currentPage} · Items {offset + 1}–{offset + events.length}
            </span>
            <button
              className="btn btn-secondary"
              disabled={loading || events.length < PAGE_SIZE}
              onClick={() => setOffset((current) => current + PAGE_SIZE)}
              type="button"
            >
              Next
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
