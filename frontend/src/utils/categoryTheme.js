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

import heroConcertImg from "../assets/hero-concert.jpg";
import posterArtsImg from "../assets/poster-arts.jpg";
import posterMusicImg from "../assets/poster-music.jpg";
import posterTechImg from "../assets/poster-tech.jpg";

const CATEGORY_THEMES = [
  {
    keywords: ["music", "concert", "jazz", "rock", "festival", "dj", "club", "party"],
    gradient: "from-indigo-900/90 via-violet-900/80 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    image: posterMusicImg,
    icon: Music,
  },
  {
    keywords: ["conference", "summit", "business", "leadership", "startup", "tech", "ai", "dev", "workshop", "code"],
    gradient: "from-slate-900/90 via-brand-900/70 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    image: posterTechImg,
    icon: Cpu,
  },
  {
    keywords: ["theater", "theatre", "drama", "comedy", "standup", "stage", "art", "exhibition", "gallery", "design"],
    gradient: "from-amber-900/85 via-rose-950/80 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    image: posterArtsImg,
    icon: Theater,
  },
  {
    keywords: ["sport", "match", "tournament", "marathon", "fitness"],
    gradient: "from-emerald-900/85 via-teal-950/80 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    image: heroConcertImg,
    icon: Trophy,
  },
  {
    keywords: ["film", "cinema", "movie", "screening"],
    gradient: "from-zinc-900/90 via-slate-900/80 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    image: posterArtsImg,
    icon: Film,
  },
  {
    keywords: ["food", "culinary", "dining", "tasting", "wine"],
    gradient: "from-orange-900/85 via-amber-950/80 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    image: heroConcertImg,
    icon: Utensils,
  },
];

const FALLBACK_IMAGES = [posterMusicImg, posterTechImg, posterArtsImg, heroConcertImg];

const FALLBACK_THEMES = [
  {
    gradient: "from-brand-900/80 via-obsidian-900 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    icon: Sparkles,
  },
  {
    gradient: "from-violet-950/85 via-obsidian-900 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    icon: Briefcase,
  },
  {
    gradient: "from-amber-950/85 via-obsidian-900 to-obsidian-950",
    pill: "bg-obsidian-900/90 text-white ring-1 ring-white/20",
    icon: Palette,
  },
];

export function getCategoryTheme(category = "", seed = 0) {
  const normalized = category.trim().toLowerCase();
  const matched = CATEGORY_THEMES.find((theme) =>
    theme.keywords.some((keyword) => normalized.includes(keyword)),
  );
  if (matched) {
    return matched;
  }

  let hash = Number(seed) || 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = hash * 31 + normalized.charCodeAt(i);
  }
  const index = Math.abs(hash) % FALLBACK_THEMES.length;
  const imgIndex = Math.abs(hash) % FALLBACK_IMAGES.length;
  return {
    ...FALLBACK_THEMES[index],
    image: FALLBACK_IMAGES[imgIndex],
  };
}
