import { Link } from "react-router-dom";

import { formatDateTime, formatPrice, isEventPast } from "../utils/format";

export default function EventCard({ event }) {
  const soldOut = event.available_seats === 0;
  const past = isEventPast(event.starts_at);

  return (
    <article className="card flex h-full flex-col p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="badge bg-brand-50 text-brand-700">{event.category}</span>
        {past && <span className="badge bg-slate-100 text-slate-600">Past</span>}
        {!past && soldOut && <span className="badge bg-rose-100 text-rose-700">Sold out</span>}
        {!past && !soldOut && (
          <span className="badge bg-emerald-100 text-emerald-700">
            {event.available_seats} seats left
          </span>
        )}
      </div>

      <h2 className="text-lg font-semibold text-slate-900">
        <Link className="hover:text-brand-700" to={`/events/${event.id}`}>
          {event.name}
        </Link>
      </h2>
      <dl className="mt-3 space-y-1 text-sm text-slate-600">
        <div className="flex gap-2">
          <dt className="font-medium text-slate-700">When</dt>
          <dd>{formatDateTime(event.starts_at)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-medium text-slate-700">Where</dt>
          <dd>{event.venue}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-medium text-slate-700">Price</dt>
          <dd>{formatPrice(event.ticket_price)}</dd>
        </div>
      </dl>

      <div className="mt-auto pt-4">
        <Link className="btn btn-primary" to={`/events/${event.id}`}>
          View details
        </Link>
      </div>
    </article>
  );
}
