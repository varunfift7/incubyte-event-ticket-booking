import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="card mx-auto max-w-lg p-8 text-center">
      <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-2 text-slate-600">The page you requested does not exist.</p>
      <p className="mt-6">
        <Link className="btn btn-primary" to="/events">
          Browse events
        </Link>
      </p>
    </section>
  );
}
