import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  Tag,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import heroConcertImg from "../assets/hero-concert.jpg";
import inviteIllustrationImg from "../assets/invite-illustration.jpg";
import { getErrorMessage } from "../api/client";
import { searchEvents } from "../api/events";
import CountdownTimer from "../components/CountdownTimer";
import EventCard from "../components/EventCard";
import EventCardSkeleton from "../components/EventCardSkeleton";
import { BrandStarburst } from "../components/Layout";
import { FadeIn, StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import NearbyVenueMap from "../components/NearbyVenueMap";
import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import { getCategoryTheme } from "../utils/categoryTheme";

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
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const carouselRef = useRef(null);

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
          setSpotlightIndex(data.length > 1 ? 1 : 0);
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

  const categoryCards = useMemo(() => {
    const counts = new Map();
    events.forEach((event) => {
      const cat = event.category || "Other";
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    const list = Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
      theme: getCategoryTheme(name),
    }));
    if (list.length > 0) {
      return list;
    }
    return QUICK_CATEGORIES.map((name) => ({
      name,
      count: 0,
      theme: getCategoryTheme(name),
    }));
  }, [events]);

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

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const featuredEvents = useMemo(() => events.slice(0, 6), [events]);

  function moveSpotlight(delta) {
    if (featuredEvents.length === 0) {
      return;
    }
    setSpotlightIndex((current) => {
      const next = (current + delta + featuredEvents.length) % featuredEvents.length;
      if (carouselRef.current) {
        carouselRef.current.scrollBy({ left: delta * 340, behavior: "smooth" });
      }
      return next;
    });
  }

  function handleShareInvite() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2200);
  }

  const nextUpcomingEvent = events[0] ?? null;
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const showPagination = offset > 0 || events.length >= PAGE_SIZE;

  return (
    <div className="space-y-14 pb-6">
      <FadeIn>
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-obsidian-900 shadow-elevated">
          <div className="relative min-h-[450px] sm:min-h-[500px]">
            <img
              alt="Live concert crowd facing stage lighting"
              className="absolute inset-0 h-full w-full object-cover object-center"
              src={heroConcertImg}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-obsidian-950/75 via-obsidian-950/35 to-obsidian-950"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-obsidian-950/85 via-transparent to-obsidian-950/60"
            />

            <div className="relative flex min-h-[450px] flex-col justify-between p-6 sm:min-h-[500px] sm:p-10 lg:p-12">
              <div className="flex flex-col items-start justify-between gap-6 sm:flex-row">
                <BrandStarburst className="h-5 w-5 text-white/90" />

                <div className="flex flex-col items-start gap-4 sm:items-end">
                  <h1 className="font-display text-left text-3xl font-bold uppercase leading-[1.1] tracking-wider text-white sm:text-right sm:text-5xl">
                    Every night has its
                    <span className="mt-1 block text-brand-500">story.</span>
                  </h1>
                  <CountdownTimer
                    eventName={nextUpcomingEvent?.name}
                    targetIso={nextUpcomingEvent?.starts_at}
                  />
                </div>
              </div>

              <div className="my-auto max-w-xs py-4">
                <p className="text-sm leading-relaxed text-zinc-200/90">
                  Explore vibrant live concerts, tech summits, and shows — pick your seats, choose
                  your pass, and check out in seconds.
                </p>
              </div>

              <div className="flex flex-col justify-between gap-5 border-t border-white/10 pt-6 sm:flex-row sm:items-end">
                <div>
                  <p className="font-display text-xl font-bold uppercase leading-tight tracking-wide text-white sm:text-3xl">
                    Find the <span className="text-brand-500">event</span>
                    <span className="block">that will be yours.</span>
                  </p>
                </div>

                <button
                  className="btn btn-primary shrink-0 rounded-md px-7 py-3 text-xs font-bold uppercase tracking-widest"
                  onClick={() => scrollToSection("events-catalog")}
                  type="button"
                >
                  Go to events
                </button>
              </div>
            </div>
          </div>
        </section>
      </FadeIn>

      {!loading && !error && featuredEvents.length > 0 && (
        <section aria-labelledby="happening-heading" className="space-y-6">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <div className="hidden w-20 sm:block" />
            <h2 className="section-heading" id="happening-heading">
              What&apos;s happening today
            </h2>
            <div className="flex items-center gap-2">
              <button
                aria-label="Scroll featured events left"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-obsidian-850 text-zinc-300 transition hover:border-brand-500 hover:text-white"
                onClick={() => moveSpotlight(-1)}
                type="button"
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              </button>
              <button
                aria-label="Scroll featured events right"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-obsidian-850 text-zinc-300 transition hover:border-brand-500 hover:text-white"
                onClick={() => moveSpotlight(1)}
                type="button"
              >
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="flex snap-x snap-mandatory items-stretch gap-5 overflow-x-auto px-1 py-3"
            ref={carouselRef}
            style={{ scrollbarWidth: "thin" }}
          >
            {featuredEvents.map((event, index) => {
              const isSpotlight = index === spotlightIndex;
              return (
                <motion.div
                  animate={{
                    scale: isSpotlight ? 1.03 : 0.98,
                    opacity: isSpotlight ? 1 : 0.88,
                  }}
                  className={`w-[290px] shrink-0 snap-center rounded-2xl transition-shadow sm:w-[350px] ${
                    isSpotlight ? "ring-2 ring-brand-500/70 shadow-glow" : ""
                  }`}
                  key={`feat-${event.id}`}
                  onMouseEnter={() => setSpotlightIndex(index)}
                  transition={{ duration: 0.2 }}
                >
                  <EventCard event={event} />
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      <section aria-labelledby="categories-heading" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              className="font-display text-lg font-bold uppercase tracking-wider text-white sm:text-xl"
              id="categories-heading"
            >
              Event categories
            </h2>
            <p className="text-xs text-zinc-400">Jump straight into the vibe you want</p>
          </div>
          {appliedFilters.category && (
            <button
              className="btn btn-secondary btn-sm rounded-full"
              onClick={() => handleQuickCategory(appliedFilters.category)}
              type="button"
            >
              All categories
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categoryCards.slice(0, 6).map(({ name, count, theme }) => {
            const active = appliedFilters.category.toLowerCase() === name.toLowerCase();
            const CategoryIcon = theme.icon;
            return (
              <button
                className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all ${
                  active
                    ? "border-brand-500 ring-2 ring-brand-500/40 shadow-glow"
                    : "border-white/10 hover:border-white/25"
                }`}
                key={name}
                onClick={() => handleQuickCategory(name)}
                type="button"
              >
                <img
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover opacity-40 transition-transform duration-300 group-hover:scale-110"
                  src={theme.image}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/65 to-obsidian-950/35"
                />
                <div className="relative flex flex-col justify-between gap-4">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-brand-400 backdrop-blur-xs">
                    <CategoryIcon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-display text-sm font-bold uppercase tracking-wide text-white">
                      {name}
                    </div>
                    {count > 0 && (
                      <div className="text-[11px] font-medium text-zinc-400">
                        {count} event{count === 1 ? "" : "s"}
                      </div>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="filters-heading" className="space-y-5" id="events-filters">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              className="font-display text-lg font-bold uppercase tracking-wider text-white"
              id="filters-heading"
            >
              Filter &amp; explore
            </h2>
            <p className="text-xs text-zinc-400">
              Search by name, venue, category, date range, or price range.
            </p>
          </div>
        </div>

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
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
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
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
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
                placeholder="City Hall, Skyline Arena…"
                type="text"
                value={filters.venue}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <button
              aria-expanded={showAdvanced}
              className="btn btn-ghost btn-sm text-zinc-300"
              onClick={() => setShowAdvanced((open) => !open)}
              type="button"
            >
              <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5 text-brand-400" />
              {showAdvanced ? "Hide date & price filters" : "Date & price filters"}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {activeFilterCount > 0 && (
                <span className="badge bg-brand-500/20 text-brand-300 ring-1 ring-brand-500/40">
                  <Filter aria-hidden="true" className="h-3 w-3" />
                  {activeFilterCount} active
                </span>
              )}
              <button className="btn btn-secondary btn-sm" onClick={handleReset} type="button">
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                className="btn btn-primary btn-sm px-5 py-2 text-xs uppercase tracking-wider"
                type="submit"
              >
                Apply filters
              </button>
            </div>
          </div>

          <div
            className={`grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-4 ${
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
      </section>

      {!loading && !error && events.length > 0 && <NearbyVenueMap events={events} />}

      <section className="overflow-hidden rounded-2xl bg-cream text-obsidian-950 shadow-elevated">
        <div className="grid items-center gap-6 px-6 py-8 sm:px-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-7">
            <h2 className="font-display text-2xl font-bold leading-tight text-obsidian-950 sm:text-3xl">
              Invite a friend — make the night unforgettable!
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-zinc-700">
              Share upcoming concerts, tech summits, and live performances with your crew and lock
              in seats before the venue sells out.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                className="inline-flex items-center gap-2 rounded-lg border border-obsidian-950/30 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-obsidian-950 transition hover:bg-obsidian-950 hover:text-white"
                onClick={() => scrollToSection("events-catalog")}
                type="button"
              >
                Go to events
                <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-obsidian-900/80 transition hover:bg-black/5"
                onClick={handleShareInvite}
                type="button"
              >
                {copiedInvite ? (
                  <>
                    <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-700" />
                    Link copied!
                  </>
                ) : (
                  <>
                    <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Copy invite link
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex justify-center md:col-span-5 md:justify-end">
            <img
              alt="Friends celebrating live music together"
              className="h-44 w-auto rounded-xl object-contain sm:h-52"
              src={inviteIllustrationImg}
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="catalog-heading" className="space-y-6" id="events-catalog">
        <div className="text-center">
          <h2 className="section-heading" id="catalog-heading">
            Coming soon to your city
          </h2>
          {!loading && !error && events.length > 0 && (
            <p aria-live="polite" className="mt-2 text-xs font-medium text-zinc-400">
              Showing <span className="font-bold text-white">{events.length}</span> upcoming event
              {events.length === 1 ? "" : "s"}
              {showPagination ? ` · Page ${currentPage}` : ""}
            </p>
          )}
        </div>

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
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 text-brand-400"
            >
              <CalendarRange className="h-7 w-7" />
            </span>
            <h3 className="mt-4 font-display text-lg font-bold uppercase tracking-wide text-white">
              No upcoming events found
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-zinc-400">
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
          <StaggerGrid className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <StaggerItem className="h-full" key={event.id}>
                <EventCard event={event} />
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}

        {showPagination && !loading && (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-6">
            <button
              className="btn btn-secondary"
              disabled={offset === 0 || loading}
              onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
              type="button"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              Previous
            </button>
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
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
      </section>
    </div>
  );
}
