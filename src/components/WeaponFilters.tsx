import { useLanguage } from "../contexts/LanguageContext";
import { WEAPON_INFO } from "../data/weaponInfo";

export type WeaponSelected = { rarity: number[]; stat: string; type: string };
// eslint-disable-next-line react-refresh/only-export-components
export const NO_WEAPON_FILTER: WeaponSelected = { rarity: [], stat: "", type: "" };

// eslint-disable-next-line react-refresh/only-export-components
export const WEAPON_THAI: Record<string, string> = {
  Sword: "ดาบมือเดียว", Claymore: "ดาบใหญ่", Polearm: "หอก", Catalyst: "สื่อเวท", Bow: "ธนู",
  ATK: "พลังโจมตี", HP: "พลังชีวิต", DEF: "พลังป้องกัน", "Elemental Mastery": "ความชำนาญธาตุ", "Energy Recharge": "การฟื้นฟูพลังงาน",
  "CRIT Rate": "อัตราคริ", "CRIT DMG": "ความแรงคริ", "Physical DMG Bonus": "โบนัสความเสียหายกายภาพ",
};

// eslint-disable-next-line react-refresh/only-export-components
export function matchesWeapon(name: string, { rarity, stat, type }: WeaponSelected) {
  const info = WEAPON_INFO[name];
  return (!rarity.length || rarity.includes(info?.rarity ?? 0)) && (!stat || info?.stat === stat) && (!type || info?.type === type);
}

const stats = [...new Set(Object.values(WEAPON_INFO).map((info) => info.stat).filter(Boolean))];

export default function WeaponFilters({ selected, onChange }: { selected: WeaponSelected; onChange: (next: WeaponSelected) => void }) {
  const { language, t } = useLanguage();
  const label = (value: string) => language === "th" ? WEAPON_THAI[value] ?? value : value;
  const count = selected.rarity.length + (selected.stat ? 1 : 0) + (selected.type ? 1 : 0);
  const look = (on: boolean) => `flex h-10 items-center justify-center rounded-full border bg-black/25 ${on ? "border-amber-300 bg-amber-300/20" : "border-transparent hover:border-indigo-200/30"}`;
  const row = "flex flex-wrap items-center gap-3";
  const title = "w-full text-sm font-semibold text-gray-400 sm:w-28";

  return (
    <div className="space-y-4 rounded-xl border border-indigo-200/15 p-4">
      <div role="group" aria-label={t("Weapon", "อาวุธ")} className={row}>
        <span className={title}>{t("Weapon", "อาวุธ")}</span>
        {["Sword", "Claymore", "Polearm", "Catalyst", "Bow"].map((value) => {
          const on = selected.type === value;
          return (
            <button key={value} type="button" title={label(value)} aria-pressed={on} onClick={() => onChange({ ...selected, type: on ? "" : value })} className={`w-10 ${look(on)}`}>
              <img src={`/images/filters/${value.toLowerCase()}.webp`} alt={label(value)} className="h-7 w-7 object-contain" />
            </button>
          );
        })}
      </div>
      <div role="group" aria-label={t("Rarity", "ระดับ")} className={row}>
        <span className={title}>{t("Rarity", "ระดับ")}</span>
        {[5, 4, 3].map((value) => {
          const on = selected.rarity.includes(value);
          return (
            <button key={value} type="button" aria-label={`${value}★`} aria-pressed={on} className={`px-4 ${look(on)}`}
              onClick={() => onChange({ ...selected, rarity: on ? selected.rarity.filter((v) => v !== value) : [...selected.rarity, value] })}>
              <span aria-hidden="true">{"⭐".repeat(value)}</span>
            </button>
          );
        })}
      </div>
      <div className={row}>
        <span className={title}>{t("Other filters", "ตัวกรองอื่น ๆ")}</span>
        <select aria-label={t("Secondary stat", "ค่าสถานะรอง")} value={selected.stat} className="min-w-56 px-4 py-2 text-sm"
          onChange={(e) => onChange({ ...selected, stat: e.target.value })}>
          <option value="">{t("Secondary stat", "ค่าสถานะรอง")}</option>
          {stats.map((value) => <option key={value} value={value}>{label(value)}</option>)}
        </select>
        {count > 0 && <button type="button" onClick={() => onChange(NO_WEAPON_FILTER)} className="text-xs font-semibold text-amber-200 underline">{t("Clear filters", "ล้างตัวกรอง")}</button>}
      </div>
    </div>
  );
}
