import { useState } from "react";
import CharacterRoster from "../components/CharacterRoster";
import WishCollection from "../components/WishCollection";
import { useLanguage } from "../contexts/LanguageContext";

export default function WeaponCollection() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<"roster" | "history">("roster");
  const tabs = [["roster", t("Checklist", "เช็กลิสต์อาวุธ")], ["history", t("Wish details", "รายละเอียดการสุ่ม")]] as const;
  return (
    <>
      <div className="flex gap-4 px-4 pt-4 text-white sm:px-6">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}
            className={`border-b-2 pb-1 text-sm font-semibold ${tab === id ? "border-amber-300" : "border-transparent opacity-60"}`}>{label}</button>
        ))}
      </div>
      {tab === "roster" ? <CharacterRoster kind="weapon" /> : <WishCollection kind="weapon" />}
    </>
  );
}
