import { useEffect } from "react";
import { Pencil, X } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { type BannerKind, type HistoryBanner } from "../data/bannerHistory";
import { bannerImageUrl } from "../data/bannerImages";
import { getGameItemImageSrc, hideBrokenGameImage } from "../lib/gameImages";
import BannerPulls, { type BannerPull, type PullAccount } from "./BannerPulls";

export type BannerStatus = "live" | "ended" | "upcoming";

export const KIND_STYLE: Record<BannerKind, { en: string; th: string; chip: string; gradient: string }> = {
  character_event: { en: "Character", th: "ตัวละคร", chip: "bg-purple-600/90 text-white", gradient: "from-purple-900/70 via-indigo-950 to-[#0b1028]" },
  weapon_event: { en: "Weapon", th: "อาวุธ", chip: "bg-amber-500/90 text-black", gradient: "from-amber-900/50 via-slate-900 to-[#0b1028]" },
  chronicled_wish: { en: "Chronicled", th: "รวมคำอธิษฐาน", chip: "bg-sky-500/90 text-white", gradient: "from-sky-900/60 via-slate-900 to-[#0b1028]" },
};

export const statusOf = (b: HistoryBanner, today: string): BannerStatus =>
  b.start && b.start > today ? "upcoming" : b.end && b.end < today ? "ended" : "live";

export function daysLeft(b: HistoryBanner): number | null {
  if (!b.end) return null;
  return Math.max(0, Math.ceil((new Date(`${b.end}T23:59:59`).getTime() - Date.now()) / 86400000));
}

export const fmtDate = (d: string | null, language: string) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString(language === "th" ? "th-TH" : "en-US", { day: "numeric", month: "short", year: "numeric" }) : "";

export const fmtRange = (b: HistoryBanner, language: string) =>
  b.start ? `${fmtDate(b.start, language)}${b.end ? ` – ${fmtDate(b.end, language)}` : ""}` : "";

const STATUS_CHIP: Record<BannerStatus, string> = {
  live: "bg-green-500/90 text-white",
  upcoming: "bg-sky-500/90 text-white",
  ended: "bg-black/60 text-gray-300",
};

function StatusChip({ status }: { status: BannerStatus }) {
  const { t } = useLanguage();
  const label = status === "live" ? t("Live", "เปิดอยู่") : status === "upcoming" ? t("Soon", "เร็วๆ นี้") : t("Ended", "จบแล้ว");
  return <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_CHIP[status]}`}>{label}</span>;
}

function recordedLabel(mine: BannerPull[], t: (en: string, th: string) => string) {
  if (mine.length === 0) return "";
  return mine.length === 1 ? `✓ ${mine[0].rolls} ${t("rolls", "โรล")}` : `✓ ${mine.length}`;
}

// The banner picture, or (when there is none) the featured characters / weapons on a coloured backdrop.
export function BannerArt({ b, className = "" }: { b: HistoryBanner; className?: string }) {
  const src = b.imageUrl || (b.image ? bannerImageUrl(b.image) : "");
  if (src) return <img src={src} alt="" loading="lazy" decoding="async" className={`absolute inset-0 h-full w-full object-cover ${className}`} />;
  const type = b.kind === "weapon_event" ? "weapon" : "character";
  return <div className={`absolute inset-0 flex items-end justify-center gap-1 bg-gradient-to-br ${KIND_STYLE[b.kind].gradient} ${className}`}>
    {b.featured.slice(0, 2).map((name) => <img key={name} src={getGameItemImageSrc(name, type, type === "character" ? "portrait" : "icon")} onError={hideBrokenGameImage} alt="" loading="lazy" className="h-4/5 w-auto max-w-[45%] object-contain" />)}
  </div>;
}

type CardProps = { b: HistoryBanner; mine: BannerPull[]; today: string; onOpen: () => void; highlight?: boolean };

export function BannerCard({ b, mine, today, onOpen, highlight }: CardProps) {
  const { t, language } = useLanguage();
  const status = statusOf(b, today);
  const left = daysLeft(b);
  const isWeapon = b.kind === "weapon_event";
  return <button type="button" onClick={onOpen} className="group relative block w-full overflow-hidden rounded-2xl border border-indigo-200/15 bg-[#0e1431] text-left shadow-lg transition hover:-translate-y-0.5 hover:border-amber-300/50 focus-visible:outline-2 focus-visible:outline-amber-300">
    <div className="relative aspect-video overflow-hidden">
      <BannerArt b={b} className="transition duration-500 group-hover:scale-105" />
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#070b1f] via-[#070b1f]/75 to-transparent" />
      <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
        <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${KIND_STYLE[b.kind].chip}`}>{t(KIND_STYLE[b.kind].en, KIND_STYLE[b.kind].th)}</span>
        {mine.length > 0 && <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-black">{recordedLabel(mine, t)}</span>}
      </div>
      <div className="absolute right-2 top-2"><StatusChip status={status} /></div>
      <div className="absolute inset-x-3 bottom-2.5">
        <p className={`truncate font-bold text-white drop-shadow ${highlight ? "text-xl" : "text-base"}`}>
          {isWeapon ? t("Weapon banner", "ตู้อาวุธ") : b.title}
          {b.debut && <span className="ml-2 rounded bg-amber-400/90 px-1.5 py-0.5 align-middle text-[10px] font-bold text-black">{t("New", "ตัวใหม่")}</span>}
        </p>
        {isWeapon && b.featured.length > 0 && <p className="truncate text-[11px] text-indigo-100/80">{b.featured.join(" · ")}</p>}
        <p className="truncate text-[11px] text-indigo-100/70">{fmtRange(b, language)}</p>
        {highlight && <p className="mt-1 flex items-center justify-between text-xs font-semibold text-amber-200"><span>{left != null && status === "live" ? `${t("Ends in", "เหลืออีก")} ${left} ${t("days", "วัน")}` : ""}</span><span>{t("Record what you got →", "บันทึกที่ได้ →")}</span></p>}
      </div>
    </div>
  </button>;
}

export function BannerRow({ b, mine, today, onOpen }: Omit<CardProps, "highlight">) {
  const { t, language } = useLanguage();
  const status = statusOf(b, today);
  return <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-xl border border-indigo-200/10 bg-[#0e1431]/70 px-3 py-2 text-left transition hover:border-amber-300/40">
    <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md"><BannerArt b={b} /></div>
    <span className={`hidden rounded-md px-2 py-0.5 text-[11px] font-semibold sm:inline ${KIND_STYLE[b.kind].chip}`}>{t(KIND_STYLE[b.kind].en, KIND_STYLE[b.kind].th)}</span>
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold text-white">{b.kind === "weapon_event" ? t("Weapon banner", "ตู้อาวุธ") : b.title}{b.debut ? <span className="ml-2 text-[11px] font-medium text-amber-200">{t("New", "ตัวใหม่")}</span> : null}</span>
      <span className="block truncate text-xs text-gray-400">{b.version} · {t("Phase", "เฟส")} {b.phase} · {fmtRange(b, language)}{b.kind === "weapon_event" && b.featured.length ? ` · ${b.featured.join(", ")}` : ""}</span>
    </span>
    {mine.length > 0 && <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-black">{recordedLabel(mine, t)}</span>}
    <StatusChip status={status} />
  </button>;
}

type DialogProps = {
  b: HistoryBanner; mine: BannerPull[]; today: string; userId: string; accounts: PullAccount[];
  isAdmin: boolean; onClose: () => void; onEdit: () => void; onChanged: () => void | Promise<void>;
};

// Big picture, what is on the banner, and where you record what you got. A bottom sheet on phones.
export function BannerDialog({ b, mine, today, userId, accounts, isAdmin, onClose, onEdit, onChanged }: DialogProps) {
  const { t, language } = useLanguage();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const status = statusOf(b, today);
  const itemType = b.kind === "weapon_event" ? "weapon" : "character";
  const title = b.kind === "weapon_event" ? t("Weapon banner", "ตู้อาวุธ") : b.title;

  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-indigo-200/20 bg-[#10152f] shadow-2xl sm:rounded-2xl">
      <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-black">
        <BannerArt b={b} />
        <button type="button" onClick={onClose} aria-label={t("Close", "ปิด")} className="absolute right-3 top-3 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"><X size={18} /></button>
      </div>
      <div className="overflow-y-auto">
        <div className="space-y-3 px-5 pb-3 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${KIND_STYLE[b.kind].chip}`}>{t(KIND_STYLE[b.kind].en, KIND_STYLE[b.kind].th)}</span>
            <StatusChip status={status} />
            {b.debut && <span className="rounded bg-amber-400/90 px-1.5 py-0.5 text-[10px] font-bold text-black">{t("New", "ตัวใหม่")}</span>}
          </div>
          <h2 className="text-2xl font-bold text-white">{title}</h2>
          <p className="text-sm text-gray-400">{t("Version", "เวอร์ชัน")} {b.version} · {t("Phase", "เฟส")} {b.phase}{fmtRange(b, language) ? ` · ${fmtRange(b, language)}` : ""}</p>
          {b.featured.length > 0 && <div className="flex flex-wrap gap-2">
            {b.featured.map((name) => <span key={name} className="inline-flex items-center gap-2 rounded-lg border border-gray-800 bg-gray-900 py-1 pl-1 pr-3 text-xs text-gray-200">
              <img src={getGameItemImageSrc(name, itemType)} onError={hideBrokenGameImage} alt="" loading="lazy" className="h-8 w-8 rounded-md bg-gray-950 object-contain" />{name}
            </span>)}
          </div>}
          {isAdmin && <button type="button" onClick={onEdit} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-700 px-2.5 py-1.5 text-xs text-gray-300 hover:bg-gray-800"><Pencil size={13} />{t("Edit banner", "แก้ไขตู้นี้")}{b.source && b.source !== "builtin" && <span className="text-[10px] text-amber-200">{b.source === "custom" ? t("added", "เพิ่มเอง") : t("edited", "แก้แล้ว")}</span>}</button>}
        </div>
        <BannerPulls bannerKey={b.key} bannerType={b.kind} featured={b.featured} userId={userId} accounts={accounts} pulls={mine} onChanged={onChanged} />
      </div>
    </div>
  </div>;
}
