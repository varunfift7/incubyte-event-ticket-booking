import { AlertCircle, CheckCircle2, Info } from "lucide-react";

const TONES = {
  error: {
    container: "border-rose-500/35 bg-rose-950/50 text-rose-100",
    iconColor: "text-rose-400",
    Icon: AlertCircle,
  },
  success: {
    container: "border-emerald-500/35 bg-emerald-950/50 text-emerald-100",
    iconColor: "text-emerald-400",
    Icon: CheckCircle2,
  },
  info: {
    container: "border-brand-500/35 bg-brand-950/40 text-zinc-100",
    iconColor: "text-brand-400",
    Icon: Info,
  },
};

export default function StatusMessage({ tone = "info", children, className = "" }) {
  const config = TONES[tone] ?? TONES.info;
  const { Icon } = config;

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm leading-relaxed shadow-soft ${config.container} ${className}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 ${config.iconColor}`} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
