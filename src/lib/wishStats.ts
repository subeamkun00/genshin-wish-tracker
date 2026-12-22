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
  banner_key: string;
  rolls: number;
  created_at: string;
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
  // Only on the Banners page, not in the imported history.
  fromBanner?: boolean;
};

export type Analysis = {
  fiveStars: FiveStar[]; // oldest first
  currentPity: Record<string, number>;
  lastFiveStar: Record<string, FiveStar | null>;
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
  // Merge in the Banners page records. One that is already in the history is counted once;
  // the rest are added, dated on the first day of their banner.
  const historyStart = sorted[0]?.obtained_at.slice(0, 10);
  const byKey = new Map(banners.map((b) => [b.key, b]));
  const taken = new Set<string>();
  const added: FiveStar[] = [];

  for (const m of manual) {
    if (m.rarity !== 5) continue;
    const banner = byKey.get(m.banner_key);
    const bannerType = m.banner_type ?? banner?.kind ?? "";
    // A banner that ended before the history starts cannot be the same pull as anything in it.
    const beforeHistory = !!banner?.end && !!historyStart && banner.end < historyStart;
    let hit: FiveStar | undefined;
    if (!m.count_extra && !beforeHistory) {
      const score = (f: FiveStar) => (f.pity === m.rolls ? 0 : 2) + (f.bannerType === bannerType ? 0 : 1);
      hit = fiveStars
        .filter((f) => !taken.has(f.id) && norm(f.name) === norm(m.item_name) && f.itemType === m.item_type.toLowerCase())
        .sort((a, b) => score(a) - score(b))[0];
    }
    if (hit) {
      taken.add(hit.id);
      if (m.result) hit.outcome = m.result;
      // The history could only give a minimum: use the number you recorded on the banner.
      if (hit.incomplete && m.rolls >= hit.pity) { hit.pity = m.rolls; hit.incomplete = false; }
    } else {
      added.push({
        id: `banner-${added.length}-${m.banner_key}`, name: m.item_name, itemType: m.item_type.toLowerCase(),
        bannerType, date: banner?.start ?? m.created_at, pity: m.rolls, incomplete: false,
        outcome: m.result, fromBanner: true,
      });
    }
  }
  fiveStars.push(...added);
  fiveStars.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  return { fiveStars, currentPity, lastFiveStar };
}
