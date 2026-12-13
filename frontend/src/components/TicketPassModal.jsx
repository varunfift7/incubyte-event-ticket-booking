import { AnimatePresence, motion } from "framer-motion";
import { Calendar, MapPin, Printer, Ticket, X } from "lucide-react";
import { useEffect, useId } from "react";

import { formatDateTime, formatMoney } from "../utils/format";
import { BrandStarburst } from "./Layout";

export default function TicketPassModal({
  open,
  booking,
  paymentMethod = "Card / Instant Pay",
  slots = [],
  onClose,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handleKey = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && booking && (
        <motion.div
          animate={{ opacity: 1 }}
          aria-labelledby={titleId}
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          transition={{ duration: 0.16 }}
        >
          <motion.div
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-obsidian-850 shadow-elevated"
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            onClick={(event) => event.stopPropagation()}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-4 text-white">
              <div className="flex items-center gap-2">
                <BrandStarburst className="h-4 w-4" />
                <span className="font-display text-sm font-bold uppercase tracking-widest">
                  Digital Event Pass
                </span>
              </div>
              <button
                aria-label="Close ticket pass"
                className="rounded-lg p-1 text-white/80 transition hover:bg-black/20 hover:text-white"
                onClick={onClose}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-200">
                    {booking.event.code}
                  </span>
                  <span className="badge bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40">
                    {booking.status}
                  </span>
                </div>
                <h2
                  className="mt-2 font-display text-xl font-extrabold uppercase tracking-wide text-white"
                  id={titleId}
                >
                  {booking.event.name}
                </h2>
              </div>

              <div className="space-y-2 rounded-2xl border border-white/10 bg-obsidian-950/70 p-4 text-xs text-zinc-300">
                <p className="flex items-center gap-2">
                  <Calendar aria-hidden="true" className="h-4 w-4 text-brand-400" />
                  <span>{formatDateTime(booking.event.starts_at)}</span>
                </p>
                <p className="flex items-center gap-2">
                  <MapPin aria-hidden="true" className="h-4 w-4 text-brand-400" />
                  <span>{booking.event.venue}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Ticket aria-hidden="true" className="h-4 w-4 text-brand-400" />
                  <span>
                    {booking.ticket_count} ticket{booking.ticket_count === 1 ? "" : "s"} ·{" "}
                    {formatMoney(booking.total_price)} ({paymentMethod})
                  </span>
                </p>
                {slots.length > 0 && (
                  <p className="pt-1 font-mono text-[11px] text-brand-300">
                    Assigned slots: {slots.join(", ")}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 rounded-2xl border border-dashed border-white/20 bg-white p-4 text-obsidian-950">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                    Pass Reference
                  </p>
                  <p className="mt-0.5 font-mono text-lg font-extrabold">
                    #EVT-{String(booking.id).padStart(5, "0")}
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-600">
                    Present at venue entrance
                  </p>
                </div>

                <svg
                  aria-label="Ticket QR code"
                  className="h-16 w-16 shrink-0"
                  viewBox="0 0 64 64"
                >
                  <rect fill="#111113" height="64" rx="6" width="64" />
                  <rect fill="#ffffff" height="18" width="18" x="6" y="6" />
                  <rect fill="#111113" height="10" width="10" x="10" y="10" />
                  <rect fill="#ffffff" height="18" width="18" x="40" y="6" />
                  <rect fill="#111113" height="10" width="10" x="44" y="10" />
                  <rect fill="#ffffff" height="18" width="18" x="6" y="40" />
                  <rect fill="#111113" height="10" width="10" x="10" y="44" />
                  <rect fill="#f2643d" height="8" width="8" x="28" y="28" />
                  <rect fill="#ffffff" height="6" width="6" x="42" y="40" />
                  <rect fill="#ffffff" height="6" width="6" x="52" y="50" />
                  <rect fill="#ffffff" height="6" width="6" x="40" y="52" />
                  <rect fill="#ffffff" height="6" width="6" x="28" y="10" />
                  <rect fill="#ffffff" height="6" width="6" x="28" y="46" />
                </svg>
              </div>

              <div className="flex gap-2">
                <button
                  className="btn btn-primary flex-1 text-xs uppercase tracking-wider"
                  onClick={() => window.print?.()}
                  type="button"
                >
                  <Printer aria-hidden="true" className="h-4 w-4" />
                  Print / Save Pass
                </button>
                <button className="btn btn-secondary" onClick={onClose} type="button">
                  Done
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
