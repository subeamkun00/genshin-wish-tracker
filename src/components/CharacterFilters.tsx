import { useState } from "react";
import { CHARACTER_INFO } from "../data/characterInfo";
import { useLanguage } from "../contexts/LanguageContext";

type Key = "element" | "weapon" | "rarity" | "region" | "stat";
export type Selected = Partial<Record<Key, string[]>>;

const KEYS: Key[] = ["element", "weapon", "rarity", "region", "stat"];
const THAI: Record<string, string> = {
  Pyro: "ไฟ", Hydro: "น้ำ", Anemo: "ลม", Electro: "ไฟฟ้า", Dendro: "ไม้", Cryo: "น้ำแข็ง", Geo: "หิน",
  Sword: "ดาบมือเดียว", Claymore: "ดาบใหญ่", Polearm: "หอก", Catalyst: "สื่อเวท", Bow: "ธนู", Other: "อื่น ๆ",
  Mondstadt: "มอนด์สตัดท์", Liyue: "หลีเยว่", Inazuma: "อินาซึมะ", Sumeru: "สุเมรุ", Fontaine: "ฟงแตน", Natlan: "นาทลัน", "Nod-Krai": "นอดไคร", Snezhnaya: "สเนซนายา",
  ATK: "พลังโจมตี", HP: "พลังชีวิต", DEF: "พลังป้องกัน", "Elemental Mastery": "ความชำนาญธาตุ", "Energy Recharge": "การฟื้นฟูพลังงาน",
  "CRIT Rate": "อัตราคริ", "CRIT DMG": "ความแรงคริ", "Healing Bonus": "โบนัสการรักษา", "Physical DMG Bonus": "โบนัสความเสียหายกายภาพ",
  "Pyro DMG Bonus": "โบนัสความเสียหายไฟ", "Hydro DMG Bonus": "โบนัสความเสียหายน้ำ", "Anemo DMG Bonus": "โบนัสความเสียหายลม",
  "Electro DMG Bonus": "โบนัสความเสียหายไฟฟ้า", "Dendro DMG Bonus": "โบนัสความเสียหายไม้", "Cryo DMG Bonus": "โบนัสความเสียหายน้ำแข็ง", "Geo DMG Bonus": "โบนัสความเสียหายหิน",
};
// ในหมวดเดียวกันเลือกได้หลายค่า (อย่างใดอย่างหนึ่ง) ต่างหมวดต้องตรงทุกหมวด
// eslint-disable-next-line react-refresh/only-export-components
export function matchesFilters(name: string, selected: Selected) {
  return KEYS.every((key) => !selected[key]?.length || selected[key].includes(String(CHARACTER_INFO[name]?.[key])));
}

const ICON_ROWS: [Key, string, string, string[]][] = [
  ["element", "Element", "ประเภทธาตุ", ["Pyro", "Hydro", "Dendro", "Electro", "Anemo", "Cryo", "Geo"]],
  ["weapon", "Weapon", "อาวุธ", ["Sword", "Claymore", "Polearm", "Catalyst", "Bow"]],
];

// แสดงรูปจาก public/images/filters ถ้ายังไม่มีรูปจะแสดงชื่อแทน
function Icon({ file, label }: { file: string; label: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="text-[10px] leading-tight">{label}</span>;
  return <img src={`/images/filters/${file}.webp`} alt={label} onError={() => setFailed(true)} className="h-7 w-7 object-contain" />;
}

export default function CharacterFilters({ selected, onChange }: { selected: Selected; onChange: (next: Selected) => void }) {
  const { language, t } = useLanguage();
  // คำนวณตอนวาด เพื่อให้รวมตัวละครที่แอดมินเพิ่ม
  const OPTIONS = Object.fromEntries(KEYS.map((key) => [key,
  [...new Set(Object.values(CHARACTER_INFO).map((info) => String(info[key])))].sort((a, b) => key === "rarity" ? Number(b) - Number(a) : a.localeCompare(b)),
])) as Record<Key, string[]>;
  const count = Object.values(selected).reduce((sum, values) => sum + values.length, 0);
  const label = (value: string) => language === "th" ? THAI[value] ?? value : value;
  const toggle = (key: Key, value: string) => {
    const current = selected[key] ?? [];
    onChange({ ...selected, [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] });
  };
  const look = (on: boolean) => `flex h-10 items-center justify-center rounded-full border bg-black/25 ${on ? "border-amber-300 bg-amber-300/20" : "border-transparent hover:border-indigo-200/30"}`;
  const row = "flex flex-wrap items-center gap-3";
  const title = "w-full text-sm font-semibold text-gray-400 sm:w-28";

  return (
    <div className="space-y-4 rounded-xl border border-indigo-200/15 p-4">
      {ICON_ROWS.map(([key, en, th, values]) => (
        <div key={key} role="group" aria-label={t(en, th)} className={row}>
          <span className={title}>{t(en, th)}</span>
          {values.map((value) => {
            const on = !!selected[key]?.includes(value);
            return (
              <button key={value} type="button" title={label(value)} aria-pressed={on} onClick={() => toggle(key, value)} className={`w-10 ${look(on)}`}>
                <Icon file={value.toLowerCase()} label={label(value)} />
              </button>
            );
          })}
        </div>
      ))}
      <div role="group" aria-label={t("Rarity", "ระดับ")} className={row}>
        <span className={title}>{t("Rarity", "ระดับ")}</span>
        {["5", "4"].map((value) => {
          const on = !!selected.rarity?.includes(value);
          return (
            <button key={value} type="button" aria-label={`${value}★`} aria-pressed={on} onClick={() => toggle("rarity", value)} className={`px-4 ${look(on)}`}>
              <span aria-hidden="true">{"⭐".repeat(Number(value))}</span>
            </button>
          );
        })}
      </div>
      <div className={row}>
        <span className={title}>{t("Other filters", "ตัวกรองอื่น ๆ")}</span>
        {([["region", t("Region", "พื้นที่")], ["stat", t("Ascension stat bonus", "โบนัสค่าสถานะจากการเลื่อนขั้น")]] as const).map(([key, name]) => (
          <select key={key} aria-label={name} value={selected[key]?.[0] ?? ""} className="min-w-56 px-4 py-2 text-sm"
            onChange={(e) => onChange({ ...selected, [key]: e.target.value ? [e.target.value] : [] })}>
            <option value="">{name}</option>
            {[...OPTIONS[key]].sort((a, b) => label(a).localeCompare(label(b), language)).map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        ))}
        {count > 0 && <button type="button" onClick={() => onChange({})} className="text-xs font-semibold text-amber-200 underline">{t("Clear filters", "ล้างตัวกรอง")}</button>}
      </div>
    </div>
  );
}