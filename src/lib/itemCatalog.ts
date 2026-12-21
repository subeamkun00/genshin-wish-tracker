import { supabase } from "./supabase";
import { CHARACTERS } from "../data/characters";
import { WEAPONS } from "../data/weapons";
import { CHARACTER_INFO } from "../data/characterInfo";
import { WEAPON_INFO } from "../data/weaponInfo";

// ตัวละคร/อาวุธที่แอดมินเพิ่มเอง (ตาราง item_catalog) นำมาต่อจากรายการที่มากับแอป
export type ItemRow = {
  name: string;
  kind: "character" | "weapon";
  rarity: number;
  weapon_type: string;
  stat: string;
  element: string | null;
  region: string | null;
  image_url: string;
};

export const customItems = new Map<string, ItemRow>();

function unregister(row: ItemRow) {
  const list = row.kind === "weapon" ? WEAPONS : CHARACTERS;
  const index = list.indexOf(row.name);
  if (index >= 0) list.splice(index, 1);
  delete (row.kind === "weapon" ? WEAPON_INFO : CHARACTER_INFO)[row.name];
}

export async function loadItems(): Promise<void> {
  const { data, error } = await supabase.from("item_catalog").select("name, kind, rarity, weapon_type, stat, element, region, image_url");
  // ถ้ายังไม่ได้รัน SQL ให้ใช้เฉพาะรายการที่มากับแอป
  if (error || !data) return;
  customItems.forEach(unregister);
  customItems.clear();
  for (const row of data as ItemRow[]) {
    const list = row.kind === "weapon" ? WEAPONS : CHARACTERS;
    if (list.includes(row.name)) continue; // มีในแอปแล้ว ใช้ของเดิม
    customItems.set(row.name, row);
    list.push(row.name);
    if (row.kind === "weapon") WEAPON_INFO[row.name] = { rarity: row.rarity, type: row.weapon_type, stat: row.stat };
    else CHARACTER_INFO[row.name] = { rarity: row.rarity, element: row.element ?? "", weapon: row.weapon_type, region: row.region ?? "", stat: row.stat };
  }
  CHARACTERS.sort((a, b) => a.localeCompare(b));
}
