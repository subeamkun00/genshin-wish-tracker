import type { SyntheticEvent } from "react";

import { customItems } from "./itemCatalog";

/** Resolve Genshin item artwork from the local public/images assets. */
function safeFileName(name: string): string {
  const clean = name.trim();
  const aliases: Record<string, string> = {
    kokomi: "Sangonomiya Kokom",
    "sangonomiya kokomi": "Sangonomiya Kokom",
    raiden: "Raiden Shogun",
    childe: "Tartaglia",
    "yae": "Yae Miko",
    "hu tao": "Hu Tao",
  };
  return encodeURIComponent(aliases[clean.toLowerCase()] ?? clean);
}

export function getGameItemImageSrc(
  name: string,
  itemType: string,
  _variant: "portrait" | "icon" = "icon",
): string {
  const custom = customItems.get(name.trim());
  if (custom) return custom.image_url;
  const file = safeFileName(name);
  const isWeapon = /weapon/i.test(itemType);
  // This project stores all character artwork in character-icons (not characters).
  return isWeapon
    ? `/images/weapons/${file}.webp`
    : `/images/character-icons/${file}.webp`;
}

export function getGameItemFallbackSrc(name: string, itemType: string): string {
  return getGameItemImageSrc(name, itemType, "icon");
}

/** Hide a broken image instead of showing the browser's broken-image icon. */
export function hideBrokenGameImage(event: SyntheticEvent<HTMLImageElement>): void {
  event.currentTarget.style.visibility = "hidden";
}
