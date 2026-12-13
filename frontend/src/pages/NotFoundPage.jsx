import { Compass } from "lucide-react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="card mx-auto max-w-lg p-10 text-center">
      <span
        aria-hidden="true"
        className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/20 text-brand-400"
      >
        <Compass className="h-7 w-7" />
      </span>
      <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-brand-400">
        404 · Route not found
      </p>
      <h1 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide text-white">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-zinc-400">
        The page you requested does not exist or may have moved.
      </p>
      <div className="mt-6">
        <Link className="btn btn-primary" to="/events">
          Browse upcoming events
        </Link>
      </div>
    </section>
  );
}
