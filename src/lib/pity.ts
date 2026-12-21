export type PityWish = {
  rarity: number;
  banner_type: string;
  obtained_at: string;
};

export type PityResult = {
  banner_type: string;
  pity: number;
  maxPity: number;
  softPityStart: number;
  remaining: number;
  lastFiveStar: string | null;
  hasFiveStar: boolean;
  isSoftPity: boolean;
};

/**
 * Approximate soft-pity starting points used for display only.
 * These are not guarantees and may differ from the game's hidden rates.
 */
export const BANNER_PITY_SETTINGS: Record<
  string,
  { maxPity: number; softPityStart: number }
> = {
  character_event: { maxPity: 90, softPityStart: 74 },
  weapon_event: { maxPity: 80, softPityStart: 63 },
  standard: { maxPity: 90, softPityStart: 74 },
  chronicled_wish: { maxPity: 90, softPityStart: 74 },
};

export const BANNER_TYPES = Object.keys(BANNER_PITY_SETTINGS);

export function calculatePity(wishes: PityWish[]): PityResult[] {
  return BANNER_TYPES.map((bannerType) => {
    const settings = BANNER_PITY_SETTINGS[bannerType];
    const bannerWishes = wishes
      .filter((wish) => wish.banner_type === bannerType)
      .sort(
        (a, b) =>
          new Date(b.obtained_at).getTime() -
          new Date(a.obtained_at).getTime()
      );

    let pity = 0;
    let lastFiveStar: string | null = null;

    for (const wish of bannerWishes) {
      if (wish.rarity === 5) {
        lastFiveStar = wish.obtained_at;
        break;
      }
      pity += 1;
    }

    const hasFiveStar = lastFiveStar !== null;

    return {
      banner_type: bannerType,
      pity,
      maxPity: settings.maxPity,
      softPityStart: settings.softPityStart,
      remaining: Math.max(settings.maxPity - pity, 0),
      lastFiveStar,
      hasFiveStar,
      isSoftPity: hasFiveStar && pity >= settings.softPityStart,
    };
  });
}
