import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Clock, Compass, MapPin, Ticket } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { getCategoryTheme } from "../utils/categoryTheme";
import { formatDateParts, formatMoney } from "../utils/format";

const PIN_SLOTS = [
  { x: 24, y: 32 },
  { x: 56, y: 24 },
  { x: 74, y: 54 },
  { x: 42, y: 66 },
  { x: 64, y: 78 },
  { x: 26, y: 74 },
];

function computePinPosition(venue = "", index = 0) {
  let hash = index * 17;
  for (let i = 0; i < venue.length; i += 1) {
    hash = (hash * 31 + venue.charCodeAt(i)) % 997;
  }
  const slot = PIN_SLOTS[index % PIN_SLOTS.length];
  const jitterX = (hash % 9) - 4;
  const jitterY = ((hash >> 3) % 9) - 4;
  return {
    left: `${Math.min(84, Math.max(14, slot.x + jitterX))}%`,
    top: `${Math.min(82, Math.max(16, slot.y + jitterY))}%`,
  };
}

export default function NearbyVenueMap({ events }) {
  const nearbyEvents = useMemo(() => events.slice(0, 6), [events]);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (nearbyEvents.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!nearbyEvents.some((item) => item.id === selectedId)) {
      setSelectedId(nearbyEvents[0].id);
    }
  }, [nearbyEvents, selectedId]);

  if (nearbyEvents.length === 0) {
    return null;
  }

  const selectedEvent =
    nearbyEvents.find((item) => item.id === selectedId) ?? nearbyEvents[0];

  return (
    <section aria-labelledby="nearby-heading" className="space-y-6" id="nearby-map">
      <div className="text-center">
        <h2 className="section-heading" id="nearby-heading">
          See what&apos;s nearby
        </h2>
        <p className="mt-1.5 text-xs font-medium uppercase tracking-widest text-zinc-400">
          Select a venue on the list or map pin to inspect live availability
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          {nearbyEvents.map((event) => {
            const active = event.id === selectedEvent?.id;
            const theme = getCategoryTheme(event.category, event.id);
            const dateParts = formatDateParts(event.starts_at);
            return (
              <div
                className={`group flex items-stretch overflow-hidden rounded-xl border transition-all duration-150 ${
                  active
                    ? "border-brand-500 bg-obsidian-800 shadow-glow"
                    : "border-white/10 bg-obsidian-850 hover:border-white/25 hover:bg-obsidian-800"
                }`}
                key={event.id}
              >
                <button
                  className="flex min-w-0 flex-1 items-center gap-3.5 p-2.5 text-left"
                  onClick={() => setSelectedId(event.id)}
                  onMouseEnter={() => setSelectedId(event.id)}
                  type="button"
                >
                  <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-obsidian-950">
                    <img
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                      src={theme.image}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-xs font-bold uppercase tracking-wider text-white sm:text-sm">
                      {event.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <Clock aria-hidden="true" className="h-3 w-3 shrink-0 text-zinc-500" />
                      {dateParts.month} {dateParts.day} · {dateParts.time}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-zinc-400">
                      {event.venue}
                    </p>
                  </div>
                </button>

                <Link
                  className="flex shrink-0 items-center gap-1 border-l border-white/10 px-3 text-[11px] font-bold uppercase tracking-wider text-zinc-300 transition hover:bg-brand-500 hover:text-white"
                  to={`/events/${event.id}`}
                >
                  <span className="hidden sm:inline">Learn more</span>
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>

        <div className="relative min-h-[340px] overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f13] shadow-soft lg:col-span-7">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
            preserveAspectRatio="xMidYMid slice"
            viewBox="0 0 800 480"
          >
            <defs>
              <pattern height="40" id="map-grid" patternUnits="userSpaceOnUse" width="40">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="rgba(255,255,255,0.035)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect fill="#0d0f13" height="480" width="800" />
            <rect fill="url(#map-grid)" height="480" width="800" />
            <path
              d="M -20 90 C 160 120, 260 60, 420 140 C 560 210, 650 320, 820 350"
              fill="none"
              stroke="#192338"
              strokeWidth="44"
            />
            <path
              d="M 110 -10 L 180 490 M 330 -10 L 290 490 M 540 -10 L 610 490 M -10 220 L 810 190 M -10 340 L 810 290 M 90 430 L 740 80"
              fill="none"
              stroke="#242936"
              strokeWidth="3"
            />
            <path
              d="M 40 160 L 760 240 M 240 20 L 480 460"
              fill="none"
              stroke="#3b2c25"
              strokeWidth="2"
            />
            <circle cx="420" cy="210" fill="none" r="95" stroke="#2c3342" strokeWidth="1.5" />
            <circle cx="420" cy="210" fill="none" r="175" stroke="#1f2430" strokeWidth="1.5" />
          </svg>

          <div className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-obsidian-950/85 px-3 py-1 text-[11px] font-semibold text-zinc-300 backdrop-blur-md">
            <Compass aria-hidden="true" className="h-3.5 w-3.5 text-brand-400" />
            <span>Interactive Venue Radar · {nearbyEvents.length} active pins</span>
          </div>

          {nearbyEvents.map((event, index) => {
            const active = event.id === selectedEvent?.id;
            const pos = computePinPosition(event.venue, index);
            const theme = getCategoryTheme(event.category, event.id);
            return (
              <motion.button
                animate={{ scale: active ? 1.12 : 1 }}
                aria-label={`Select venue ${event.venue} for ${event.name}`}
                className="group absolute -translate-x-1/2 -translate-y-1/2 focus-visible:outline-none"
                key={event.id}
                onClick={() => setSelectedId(event.id)}
                style={pos}
                transition={{ duration: 0.18 }}
                type="button"
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute -inset-2 animate-ping rounded-xl bg-brand-500/35"
                  />
                )}
                <span
                  className={`relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border-2 shadow-elevated transition-colors ${
                    active
                      ? "border-brand-500 ring-2 ring-brand-500/40"
                      : "border-white/30 hover:border-brand-400"
                  }`}
                >
                  <img alt="" className="h-full w-full object-cover" src={theme.image} />
                </span>
                <span
                  aria-hidden="true"
                  className={`mx-auto -mt-1 block h-2.5 w-2.5 rotate-45 border-b-2 border-r-2 bg-obsidian-950 ${
                    active ? "border-brand-500" : "border-white/30"
                  }`}
                />
              </motion.button>
            );
          })}

          <AnimatePresence mode="wait">
            {selectedEvent && (
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="absolute bottom-4 left-4 right-4 flex flex-col gap-3 rounded-xl border border-white/15 bg-obsidian-950/90 p-3.5 shadow-elevated backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
                exit={{ opacity: 0, y: 6 }}
                initial={{ opacity: 0, y: 6 }}
                key={selectedEvent.id}
                transition={{ duration: 0.18 }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-400" />
                    <span className="truncate text-xs font-semibold text-brand-300">
                      {selectedEvent.venue}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-display text-sm font-bold uppercase tracking-wide text-white">
                    {selectedEvent.name}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {selectedEvent.available_seats > 0
                      ? `${selectedEvent.available_seats} seats left · ${formatMoney(selectedEvent.ticket_price)}`
                      : "Sold out"}
                  </p>
                </div>

                <Link
                  className="btn btn-primary btn-sm shrink-0 uppercase tracking-wider"
                  to={`/events/${selectedEvent.id}`}
                >
                  <Ticket aria-hidden="true" className="h-3.5 w-3.5" />
                  Book tickets
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
