import { useEffect, useState } from "react";

function computeParts(targetIso) {
  if (!targetIso) {
    return { days: "00", hours: "00", minutes: "00", seconds: "00" };
  }
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return {
    days: pad(days),
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
  };
}

export default function CountdownTimer({ targetIso, eventName }) {
  const [parts, setParts] = useState(() => computeParts(targetIso));

  useEffect(() => {
    setParts(computeParts(targetIso));
    if (!targetIso) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setParts(computeParts(targetIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetIso]);

  const blocks = [
    { label: "Days", value: parts.days },
    { label: "Hours", value: parts.hours },
    { label: "Minutes", value: parts.minutes },
    { label: "Seconds", value: parts.seconds },
  ];

  return (
    <div className="inline-flex flex-col items-start gap-2 sm:items-end">
      {eventName && (
        <span className="text-[11px] font-semibold uppercase tracking-widest text-brand-300">
          Next up: {eventName}
        </span>
      )}
      <div
        aria-label="Countdown to next upcoming event"
        className="grid grid-cols-4 gap-2 sm:gap-2.5"
      >
        {blocks.map((block) => (
          <div
            className="flex min-w-[58px] flex-col items-center rounded-xl border border-white/15 bg-obsidian-950/75 px-3 py-2 text-center backdrop-blur-md sm:min-w-[68px]"
            key={block.label}
          >
            <span className="font-display text-xl font-extrabold tabular-nums text-white sm:text-2xl">
              {block.value}
            </span>
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              {block.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
