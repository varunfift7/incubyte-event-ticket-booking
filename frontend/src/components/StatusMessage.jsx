import { AlertCircle, CheckCircle2, Info } from "lucide-react";

const TONES = {
  error: {
    container: "border-rose-200/90 bg-rose-50/90 text-rose-900",
    iconColor: "text-rose-600",
    Icon: AlertCircle,
  },
  success: {
    container: "border-emerald-200/90 bg-emerald-50/90 text-emerald-900",
    iconColor: "text-emerald-600",
    Icon: CheckCircle2,
  },
  info: {
    container: "border-indigo-200/80 bg-indigo-50/80 text-indigo-950",
    iconColor: "text-brand-600",
    Icon: Info,
  },
};

export default function StatusMessage({ tone = "info", children, className = "" }) {
  const config = TONES[tone] ?? TONES.info;
  const { Icon } = config;

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm leading-relaxed shadow-xs ${config.container} ${className}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 ${config.iconColor}`} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
