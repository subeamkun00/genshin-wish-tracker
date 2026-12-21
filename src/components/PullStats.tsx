import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { getGameItemImageSrc } from "../lib/gameImages";
import { RESULTS, type BannerPull, type PullAccount, type PullResult } from "./BannerPulls";

type Props = {
  pulls: BannerPull[];
  accounts: PullAccount[];
  userId: string;
  bannerTitles: Record<string, string>;
  bannerDates: Record<string, string | null>;
  onClose: () => void;
};

const RING: Record<PullResult | "none", string> = {
  won: "border-green-400",
  lost: "border-red-400",
  guaranteed: "border-sky-400",
  radiance: "border-amber-300",
  none: "border-gray-700",
};

// Solid colours so the label stays readable on top of the artwork.
const BADGE: Record<PullResult, string> = {
  won: "bg-green-600 text-white",
  lost: "bg-red-600 text-white",
  guaranteed: "bg-sky-600 text-white",
  radiance: "bg-amber-400 text-black",
};

function Portrait({ name }: { name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="px-1 text-center text-[11px] font-semibold leading-tight text-gray-300">{name}</span>;
  return <img src={getGameItemImageSrc(name, "character", "portrait")} onError={() => setFailed(true)} alt={name} loading="lazy" className="h-full w-full object-contain" />;
}

// Grid of the characters you recorded: just the portrait, rolls in the corner, ring colour = result.
type SortMode = "banner_desc" | "banner_asc" | "saved_desc" | "saved_asc";

export default function PullStats({ pulls, accounts, userId, bannerTitles, bannerDates, onClose }: Props) {
  const { t, language } = useLanguage();
  const [sort, setSort] = useState<SortMode>("banner_desc");
  const [year, setYear] = useState("all");
  const [accountId, setAccountId] = useState(() => {
    const saved = localStorage.getItem(`selectedGameAccount:${userId}`);
    return accounts.some((a) => a.id === saved) ? (saved as string) : accounts[0]?.id ?? "";
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const characters = useMemo(
    () => pulls.filter((p) => p.item_type === "character" && (!accountId || p.game_account_id === accountId)),
    [pulls, accountId],
  );
  const yearOf = (p: BannerPull) => bannerDates[p.banner_key]?.slice(0, 4) ?? "";
  const years = [...new Set(characters.map(yearOf).filter(Boolean))].sort().reverse();
  const shown = useMemo(() => {
    const byBanner = (p: BannerPull) => bannerDates[p.banner_key] ?? "";
    const bySaved = (p: BannerPull) => p.created_at ?? "";
    const key = sort.startsWith("banner") ? byBanner : bySaved;
    const dir = sort.endsWith("desc") ? -1 : 1;
    return characters
      .filter((p) => year === "all" || (bannerDates[p.banner_key]?.slice(0, 4) ?? "") === year)
      .sort((a, b) => dir * key(a).localeCompare(key(b)) || dir * bySaved(a).localeCompare(bySaved(b)));
  }, [characters, sort, year, bannerDates]);
  const fiveStars = characters.filter((p) => p.rarity === 5);
  const average = fiveStars.length ? (fiveStars.reduce((sum, p) => sum + p.rolls, 0) / fiveStars.length).toFixed(1) : "-";
  const countOf = (id: PullResult) => fiveStars.filter((p) => p.result === id).length;

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div role="dialog" aria-modal="true" aria-label={t("Recorded characters", "ตัวละครที่บันทึกไว้")} className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-indigo-200/20 bg-[#10152f] shadow-2xl">
      <div className="flex items-center justify-between gap-3 border-b border-indigo-200/10 px-5 py-4">
        <h2 className="text-xl font-bold text-white">{t("Recorded characters", "ตัวละครที่บันทึกไว้")}</h2>
        <div className="flex items-center gap-2">
          {accounts.length > 1 && <select value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label={t("Game account", "บัญชีเกม")} className="rounded-lg border border-gray-700 bg-gray-950 px-3 py-1.5 text-sm text-white">{accounts.map((a) => <option key={a.id} value={a.id}>{a.nickname || "Traveler"} · {a.uid}</option>)}</select>}
          <button type="button" onClick={onClose} aria-label={t("Close", "ปิด")} className="rounded-lg p-2 text-gray-400 hover:bg-white/10 hover:text-white"><X size={18}/></button>
        </div>
      </div>

      <div className="overflow-y-auto p-5">
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-white/5 px-3 py-1.5 text-gray-200">5★ <b className="text-amber-200">{fiveStars.length}</b></span>
          <span className="rounded-lg bg-white/5 px-3 py-1.5 text-gray-200">{t("Average", "เฉลี่ย")} <b className="text-amber-200">{average}</b> {t("rolls", "โรล")}</span>
          {RESULTS.map((r) => <span key={r.id} className={`rounded-lg border px-3 py-1.5 ${r.on}`}>{t(r.en, r.th)} <b>{countOf(r.id)}</b></span>)}
        </div>

        {characters.length > 0 && <div className="mb-4 flex flex-wrap gap-2">
          <select value={sort} onChange={(e) => setSort(e.target.value as SortMode)} aria-label={t("Sort by", "เรียงตาม")} className="rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white">
            <option value="banner_desc">{t("Banner date: newest first", "วันที่ตู้: ใหม่ไปเก่า")}</option>
            <option value="banner_asc">{t("Banner date: oldest first", "วันที่ตู้: เก่าไปใหม่")}</option>
            <option value="saved_desc">{t("Recorded: latest first", "เวลาที่บันทึก: ล่าสุดก่อน")}</option>
            <option value="saved_asc">{t("Recorded: earliest first", "เวลาที่บันทึก: แรกสุดก่อน")}</option>
          </select>
          {years.length > 0 && <select value={year} onChange={(e) => setYear(e.target.value)} aria-label={t("Year", "ปี")} className="rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white">
            <option value="all">{t("All years", "ทุกปี")}</option>
            {years.map((y) => <option key={y} value={y}>{language === "th" ? Number(y) + 543 : y}</option>)}
          </select>}
        </div>}

        {characters.length === 0
          ? <p className="py-12 text-center text-sm text-gray-500">{t("No characters recorded yet.", "ยังไม่มีตัวละครที่บันทึก")}</p>
          : <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {shown.map((p) => {
              const ring = RING[p.rarity === 5 && p.result ? p.result : "none"];
              const label = RESULTS.find((r) => r.id === p.result);
              return <li key={p.id} title={`${p.item_name} · ${p.rolls} ${t("rolls", "โรล")}${label ? ` · ${t(label.en, label.th)}` : ""}${bannerTitles[p.banner_key] ? `\n${bannerTitles[p.banner_key]}` : ""}`}
                className={`relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border-2 bg-gradient-to-b ${ring} ${p.rarity === 5 ? "from-amber-400/25 to-gray-950" : "from-purple-500/25 to-gray-950"}`}>
                <Portrait name={p.item_name} />
                {p.rarity === 5 && label && p.result && <span className={`absolute right-1 top-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-tight shadow ${BADGE[p.result]}`}>{t(label.en, label.th)}</span>}
                <span className="absolute bottom-1 right-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-bold text-white">{p.rolls}</span>
              </li>;
            })}
          </ul>}
        <p className="mt-4 text-[11px] text-gray-500">{t("Number = rolls it took. Top-right label and border colour = how you got it.", "ตัวเลข = จำนวนโรลที่ใช้ ป้ายมุมขวาบนและสีขอบ = ได้มาแบบไหน")}</p>
      </div>
    </div>
  </div>;
}
