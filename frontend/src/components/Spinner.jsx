export default function Spinner({ label = "Loading…" }) {
  return (
    <div
      className="flex items-center justify-center gap-3 py-8 text-sm font-medium text-zinc-400"
      role="status"
    >
      <span
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-white/15 border-t-brand-500"
      />
      <span>{label}</span>
    </div>
  );
}
