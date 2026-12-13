import { motion } from "framer-motion";
import { ArrowRight, Calendar, MapPin, Ticket } from "lucide-react";
import { Link } from "react-router-dom";

import { getCategoryTheme } from "../utils/categoryTheme";
import { formatDateParts, formatDateTime, formatMoney, isEventPast } from "../utils/format";

export default function EventCard({ event }) {
  const soldOut = event.available_seats === 0;
  const past = isEventPast(event.starts_at);
  const lowSeats = !past && !soldOut && event.available_seats <= 5;
  const theme = getCategoryTheme(event.category);
  const CategoryIcon = theme.icon;
  const dateParts = formatDateParts(event.starts_at);

  return (
    <motion.article
      className="card group flex h-full flex-col overflow-hidden transition-shadow duration-200 hover:shadow-elevated"
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
    >
      <div
        className={`relative flex h-32 flex-col justify-between bg-gradient-to-br ${theme.gradient} p-4 text-white`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 20%, rgba(255,255,255,0.6) 0, transparent 45%), radial-gradient(circle at 15% 85%, rgba(255,255,255,0.35) 0, transparent 40%)",
          }}
        />

        <div className="relative flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-xs ring-1 ring-white/25">
            <CategoryIcon aria-hidden="true" className="h-3.5 w-3.5" />
            {event.category}
          </span>

          <div className="flex flex-col items-center rounded-xl bg-white/95 px-2.5 py-1 text-center text-slate-900 shadow-sm">
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700">
              {dateParts.month}
            </span>
            <span className="text-sm font-extrabold leading-tight">{dateParts.day}</span>
          </div>
        </div>

        <div className="relative flex items-center justify-between gap-2">
          <span className="rounded-md bg-black/25 px-2 py-0.5 font-mono text-[11px] font-medium text-white/95 backdrop-blur-xs">
            {event.code}
          </span>

          {past && (
            <span className="badge bg-slate-900/75 text-slate-100 backdrop-blur-xs">Past</span>
          )}
          {!past && soldOut && (
            <span className="badge bg-rose-500 text-white shadow-xs">Sold out</span>
          )}
          {!past && !soldOut && lowSeats && (
            <span className="badge bg-amber-400 text-amber-950 shadow-xs">
              Only {event.available_seats} left
            </span>
          )}
          {!past && !soldOut && !lowSeats && (
            <span className="badge bg-emerald-400/95 text-emerald-950 shadow-xs">
              {event.available_seats} seats left
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h2 className="text-lg font-bold leading-snug text-slate-900">
          <Link
            className="transition-colors hover:text-brand-700 focus-visible:rounded"
            to={`/events/${event.id}`}
          >
            {event.name}
          </Link>
        </h2>

        <dl className="mt-3.5 space-y-2 text-sm text-slate-600">
          <div className="flex items-start gap-2.5">
            <dt className="sr-only">When</dt>
            <Calendar aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <dd className="leading-snug">{formatDateTime(event.starts_at)}</dd>
          </div>
          <div className="flex items-start gap-2.5">
            <dt className="sr-only">Where</dt>
            <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <dd className="leading-snug">{event.venue}</dd>
          </div>
        </dl>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Ticket price
            </span>
            <span className="text-lg font-extrabold text-slate-900">
              {formatMoney(event.ticket_price)}
            </span>
          </div>

          <Link
            className={`btn btn-sm px-4 py-2 text-xs ${
              past || soldOut ? "btn-secondary" : "btn-primary"
            }`}
            to={`/events/${event.id}`}
          >
            <Ticket aria-hidden="true" className="h-3.5 w-3.5" />
            {past || soldOut ? "View details" : "Book tickets"}
            <ArrowRight
              aria-hidden="true"
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
