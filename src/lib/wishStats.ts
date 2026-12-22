import { BANNER_PITY_SETTINGS } from "./pity";
import type { HistoryBanner } from "../data/bannerHistory";

export type Outcome = "won" | "lost" | "guaranteed" | "radiance";

export const OUTCOME_META: Record<Outcome, { en: string; th: string; color: string; badge: string }> = {
  won: { en: "Won 50/50", th: "ได้เฉยๆ", color: "#4ade80", badge: "bg-green-600 text-white" },
  lost: { en: "Lost 50/50", th: "หลุดเรท", color: "#f87171", badge: "bg-red-600 text-white" },
  guaranteed: { en: "Guaranteed", th: "การันตี", color: "#38bdf8", badge: "bg-sky-600 text-white" },
  radiance: { en: "Capturing Radiance", th: "คว้าแสงดาว", color: "#fbbf24", badge: "bg-amber-400 text-black" },
};

export const POOLS = Object.keys(BANNER_PITY_SETTINGS);

export type StatWish = {
  id: string;
  wish_id: string | null;
  item_name: string;
  item_type: string;
  rarity: number;
  banner_type: string;
  obtained_at: string;
  source: string;
  pity_count: number | null;
};

export type ManualPull = {
  item_name: string;
  item_type: string;
  rarity: number;
  banner_type: string | null;
  result: Outcome | null;
  count_extra: boolean;
};

export type FiveStar = {
  id: string;
  name: string;
  itemType: string;
  bannerType: string;
  date: string;
  pity: number;
  // The first 5-star of a pool: pulls before the start of the history are unknown, so pity is a minimum.
  incomplete: boolean;
  outcome: Outcome | null;
};

export type Analysis = {
  fiveStars: FiveStar[]; // oldest first
  currentPity: Record<string, number>;
  lastFiveStar: Record<string, FiveStar | null>;
  extras: { bannerType: string | null; result: Outcome }[];
};

const norm = (s: string) => s.trim().toLocaleLowerCase();
const compareIds = (a: string | null, b: string | null) =>
  !a || !b ? 0 : a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);

// Pity comes from the order of the history, unless you typed it in on the History page (pity_count). Win / lose of each 50/50 is
// worked out from which banners were live on the day, then replaced by what you ticked on the Banners page.
export function analyzeWishes(wishes: StatWish[], banners: HistoryBanner[], manual: ManualPull[]): Analysis {
  const sorted = [...wishes].sort(
    (a, b) => Date.parse(a.obtained_at) - Date.parse(b.obtained_at) || compareIds(a.wish_id, b.wish_id),
  );

  const fiveStars: FiveStar[] = [];
  const currentPity: Record<string, number> = {};
  const lastFiveStar: Record<string, FiveStar | null> = {};

  for (const pool of POOLS) {
    let counter = 0;
    let seenFive = false;
    let last: FiveStar | null = null;
    for (const w of sorted) {
      if (w.banner_type !== pool) continue;
      counter += 1;
      if (w.rarity !== 5) continue;
      const saved = Number(w.pity_count);
      const hasSaved = Number.isInteger(saved) && saved >= 1 && saved <= BANNER_PITY_SETTINGS[pool].maxPity;
      const five: FiveStar = {
        id: w.id, name: w.item_name, itemType: w.item_type.toLowerCase(), bannerType: pool,
        date: w.obtained_at, pity: hasSaved ? saved : counter, incomplete: !hasSaved && !seenFive, outcome: null,
      };
      fiveStars.push(five);
      last = five;
      seenFive = true;
      counter = 0;
    }
    currentPity[pool] = counter;
    lastFiveStar[pool] = last;
  }

  for (const pool of ["character_event", "weapon_event"]) {
    let previousLost = false;
    for (const five of fiveStars.filter((f) => f.bannerType === pool)) {
      const day = new Date(five.date).toISOString().slice(0, 10);
      const live = banners.filter((b) => b.kind === pool && !!b.start && b.start <= day && (!b.end || day <= b.end));
      if (live.length === 0) { previousLost = false; continue; }
      const featured = live.some((b) => b.featured.some((n) => norm(n) === norm(five.name)));
      five.outcome = featured ? (previousLost ? "guaranteed" : "won") : "lost";
      previousLost = !featured;
    }
  }
  fiveStars.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  const extras: Analysis["extras"] = [];
  const taken = new Set<string>();
  for (const m of manual) {
    if (m.rarity !== 5 || !m.result) continue;
    let hit: FiveStar | undefined;
    if (!m.count_extra) {
      const candidates = fiveStars.filter((f) => !taken.has(f.id) && norm(f.name) === norm(m.item_name) && f.itemType === m.item_type.toLowerCase());
      hit = candidates.find((f) => !!m.banner_type && f.bannerType === m.banner_type) ?? candidates[0];
    }
    if (hit) { taken.add(hit.id); hit.outcome = m.result; }
    else extras.push({ bannerType: m.banner_type, result: m.result });
  }

  return { fiveStars, currentPity, lastFiveStar, extras };
}
