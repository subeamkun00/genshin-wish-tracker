import { calculatePity, type PityWish } from "./pity";

export type GachaWish = PityWish & {
  is_featured: boolean | null;
};

export type CharacterGachaStats = {
  pity: number;
  remaining: number;
  guarantee: boolean | null;
  nextChance: string;
  lastFiveStar: GachaWish | null;
  hasFiveStar: boolean;
  softPityStart: number;
  isSoftPity: boolean;
};

export function calculateCharacterGachaStats(
  wishes: GachaWish[]
): CharacterGachaStats {
  const characterWishes = wishes
    .filter((wish) => wish.banner_type === "character_event")
    .sort(
      (a, b) =>
        new Date(b.obtained_at).getTime() -
        new Date(a.obtained_at).getTime()
    );

  const characterPity = calculatePity(wishes).find(
    (result) => result.banner_type === "character_event"
  );

  const lastFiveStar =
    characterWishes.find((wish) => wish.rarity === 5) ?? null;

  let guarantee: boolean | null = null;

  if (lastFiveStar?.is_featured === false) {
    guarantee = true;
  } else if (lastFiveStar?.is_featured === true) {
    guarantee = false;
  }

  const nextChance =
    guarantee === true
      ? "Guaranteed"
      : guarantee === false
        ? "50/50"
        : "Unknown";

  return {
    pity: characterPity?.pity ?? 0,
    remaining: characterPity?.remaining ?? 90,
    guarantee,
    nextChance,
    lastFiveStar,
    hasFiveStar: characterPity?.hasFiveStar ?? false,
    softPityStart: characterPity?.softPityStart ?? 74,
    isSoftPity: characterPity?.isSoftPity ?? false,
  };
}
