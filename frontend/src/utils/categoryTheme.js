import {
  Briefcase,
  Cpu,
  Film,
  Music,
  Palette,
  Sparkles,
  Theater,
  Trophy,
  Utensils,
} from "lucide-react";

const CATEGORY_THEMES = [
  {
    keywords: ["music", "concert", "jazz", "rock", "festival", "dj"],
    gradient: "from-violet-600 via-indigo-600 to-blue-600",
    pill: "bg-violet-50 text-violet-700 ring-1 ring-violet-200/70",
    icon: Music,
  },
  {
    keywords: ["conference", "summit", "business", "leadership", "startup"],
    gradient: "from-slate-800 via-indigo-900 to-brand-700",
    pill: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70",
    icon: Briefcase,
  },
  {
    keywords: ["tech", "hackathon", "ai", "developer", "workshop", "code"],
    gradient: "from-cyan-600 via-sky-600 to-indigo-700",
    pill: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/70",
    icon: Cpu,
  },
  {
    keywords: ["sport", "match", "tournament", "marathon", "fitness"],
    gradient: "from-emerald-600 via-teal-600 to-cyan-700",
    pill: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70",
    icon: Trophy,
  },
  {
    keywords: ["theater", "theatre", "drama", "comedy", "standup", "stage"],
    gradient: "from-rose-600 via-pink-600 to-fuchsia-700",
    pill: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70",
    icon: Theater,
  },
  {
    keywords: ["art", "exhibition", "gallery", "design", "craft"],
    gradient: "from-amber-500 via-orange-600 to-rose-600",
    pill: "bg-amber-50 text-amber-800 ring-1 ring-amber-200/70",
    icon: Palette,
  },
  {
    keywords: ["film", "cinema", "movie", "screening"],
    gradient: "from-zinc-800 via-slate-800 to-violet-900",
    pill: "bg-slate-100 text-slate-700 ring-1 ring-slate-200/70",
    icon: Film,
  },
  {
    keywords: ["food", "culinary", "dining", "tasting", "wine"],
    gradient: "from-orange-500 via-amber-600 to-red-600",
    pill: "bg-orange-50 text-orange-700 ring-1 ring-orange-200/70",
    icon: Utensils,
  },
];

const FALLBACK_THEMES = [
  {
    gradient: "from-brand-600 via-violet-600 to-purple-700",
    pill: "bg-brand-50 text-brand-700 ring-1 ring-brand-200/70",
    icon: Sparkles,
  },
  {
    gradient: "from-teal-600 via-emerald-600 to-cyan-700",
    pill: "bg-teal-50 text-teal-700 ring-1 ring-teal-200/70",
    icon: Sparkles,
  },
  {
    gradient: "from-fuchsia-600 via-purple-600 to-indigo-700",
    pill: "bg-fuchsia-50 text-fuchsia-700 ring-1 ring-fuchsia-200/70",
    icon: Sparkles,
  },
];

export function getCategoryTheme(category = "") {
  const normalized = category.trim().toLowerCase();
  const matched = CATEGORY_THEMES.find((theme) =>
    theme.keywords.some((keyword) => normalized.includes(keyword)),
  );
  if (matched) {
    return matched;
  }

  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) % FALLBACK_THEMES.length;
  }
  return FALLBACK_THEMES[Math.abs(hash) % FALLBACK_THEMES.length];
}
