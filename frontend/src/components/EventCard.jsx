import { motion } from "framer-motion";
import { ArrowUpRight, Clock, Ticket } from "lucide-react";
import { Link } from "react-router-dom";

import { getCategoryTheme } from "../utils/categoryTheme";
import { formatDateParts, formatMoney, isEventPast } from "../utils/format";
import { BrandStarburst } from "./Layout";

export default function EventCard({ event }) {
  const soldOut = event.available_seats === 0;
  const past = isEventPast(event.starts_at);
  const lowSeats = !past && !soldOut && event.available_seats <= 5;
  const theme = getCategoryTheme(event.category, event.id);
  const dateParts = formatDateParts(event.starts_at);

  return (
    <motion.article
      className="card group flex h-full flex-col overflow-hidden transition-all duration-200 hover:border-brand-500/50 hover:shadow-elevated"
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
    >
      <Link
        aria-label={`View ${event.name}`}
        className="relative block h-44 overflow-hidden bg-obsidian-900"
        to={`/events/${event.id}`}
      >
        <img
          alt={`${event.name} (${event.category})`}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          loading="lazy"
          src={theme.image}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/30 to-black/30"
        />

        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {!past && !soldOut && (
              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-obsidian-950 shadow-sm">
                NEW
              </span>
            )}
            {past && (
              <span className="rounded bg-zinc-800/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300 ring-1 ring-white/15">
                Past
              </span>
            )}
            {!past && soldOut && (
              <span className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                Sold out
              </span>
            )}
            {!past && !soldOut && lowSeats && (
              <span className="rounded bg-brand-500 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                Only {event.available_seats} left
              </span>
            )}
          </div>

          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-obsidian-950 shadow-md transition-transform duration-200 group-hover:rotate-45 group-hover:bg-brand-500 group-hover:text-white"
          >
            <BrandStarburst className="h-4 w-4" />
          </span>
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="rounded-md bg-obsidian-950/85 px-2.5 py-1 text-[11px] font-semibold text-white ring-1 ring-white/20 backdrop-blur-xs">
            {event.category}
          </span>
          <span className="rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-200 backdrop-blur-xs">
            {event.code}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 gap-4 p-4 sm:p-5">
        <div className="flex w-12 shrink-0 flex-col items-center border-r border-white/10 pr-3 pt-0.5 text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            {dateParts.month}
          </span>
          <span className="mt-0.5 font-display text-2xl font-extrabold leading-none text-white">
            {dateParts.day}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="truncate font-display text-base font-bold uppercase tracking-wide text-white">
            <Link className="transition-colors hover:text-brand-400" to={`/events/${event.id}`}>
              {event.name}
            </Link>
          </h2>

          <p className="mt-1 truncate text-xs font-medium text-zinc-400">{event.venue}</p>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-300">
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden="true" className="h-3.5 w-3.5 text-zinc-500" />
              {dateParts.time}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Ticket aria-hidden="true" className="h-3.5 w-3.5 text-brand-400" />
              {formatMoney(event.ticket_price)}
            </span>
          </div>

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/10 pt-3">
            <span
              className={`text-[11px] font-semibold ${
                soldOut || past
                  ? "text-zinc-500"
                  : lowSeats
                    ? "text-brand-400"
                    : "text-emerald-400"
              }`}
            >
              {past
                ? "Ended"
                : soldOut
                  ? "No seats left"
                  : `${event.available_seats} seats left`}
            </span>

            <Link
              className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-brand-400 transition hover:text-brand-300"
              to={`/events/${event.id}`}
            >
              {past || soldOut ? "Details" : "Book"}
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
