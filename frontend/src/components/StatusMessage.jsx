const TONES = {
  error: "border-rose-200 bg-rose-50 text-rose-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
};

export default function StatusMessage({ tone = "info", children }) {
  return (
    <div
      className={`rounded-md border px-4 py-3 text-sm ${TONES[tone] ?? TONES.info}`}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
