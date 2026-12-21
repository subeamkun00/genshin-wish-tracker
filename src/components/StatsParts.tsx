import type { ReactNode } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { getGameItemImageSrc, hideBrokenGameImage } from "../lib/gameImages";
import { BANNER_PITY_SETTINGS } from "../lib/pity";
import { OUTCOME_META, type FiveStar, type StatWish } from "../lib/wishStats";

const GREEN = "#34d399";
const AMBER = "#fbbf24";
const RED = "#f87171";

export function Card({ title, subtitle, className = "", children }: { title?: string; subtitle?: string; className?: string; children: ReactNode }) {
  return <section className={`gw-panel relative rounded-2xl border border-indigo-200/15 bg-[#0e1431]/80 p-5 ${className}`}>
    {title && <div className="mb-4"><h2 className="text-xl font-bold text-white">{title}</h2>{subtitle && <p className="mt-0.5 text-xs text-indigo-100/55">{subtitle}</p>}</div>}
    {children}
  </section>;
}

export function BigStat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return <div className="gw-panel relative rounded-2xl border border-indigo-200/15 bg-[#0e1431]/80 p-4">
    <p className="text-xs text-indigo-100/60">{label}</p>
    <p className="mt-1 text-3xl font-bold text-white" style={{ fontFamily: "var(--gw-display)" }}>{value}</p>
    {sub && <p className="mt-0.5 text-xs text-amber-200/80">{sub}</p>}
  </div>;
}

const zoneColor = (pity: number, soft: number, max: number) => (pity >= max - 3 ? RED : pity >= soft ? AMBER : GREEN);

export function Gauge({ value, max, soft, label, note }: { value: number; max: number; soft: number; label: string; note?: string }) {
  const { t } = useLanguage();
  const r = 56, cx = 70, cy = 68, len = Math.PI * r;
  const pct = Math.min(1, value / max);
  const theta = Math.PI * (1 - soft / max);
  const track = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  return <div className="text-center">
    <svg viewBox="0 0 140 92" className="mx-auto w-full max-w-[190px]" role="img" aria-label={`${label}: ${value}/${max}`}>
      <path d={track} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="11" strokeLinecap="round" />
      <path d={track} fill="none" stroke={zoneColor(value, soft, max)} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${len * pct} ${len}`} />
      <line x1={cx + (r - 10) * Math.cos(theta)} y1={cy - (r - 10) * Math.sin(theta)} x2={cx + (r + 4) * Math.cos(theta)} y2={cy - (r + 4) * Math.sin(theta)} stroke="#e9c46a" strokeWidth="2" />
      <text x={cx} y="62" textAnchor="middle" fontSize="30" fontWeight="700" fill="#fff">{value}</text>
      <text x={cx} y="80" textAnchor="middle" fontSize="11" fill="#9aa0d0">/ {max}</text>
    </svg>
    <p className="mt-1 text-sm font-semibold text-white">{label}</p>
    <p className="text-xs text-indigo-100/60">{t("Soft pity from", "ซอฟต์พิตตี้เริ่ม")} {soft} · {t("left", "เหลือ")} {Math.max(0, max - value)}</p>
    {note && <p className="mt-1 text-xs font-semibold text-amber-200">{note}</p>}
  </div>;
}

export function Donut({ parts, centerLabel }: { parts: { value: number; color: string; label: string }[]; centerLabel: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = 36, circ = 2 * Math.PI * r;
  let acc = 0;
  return <div className="flex flex-col items-center gap-4">
    <svg viewBox="0 0 100 100" className="h-36 w-36" role="img" aria-label={centerLabel}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="13" />
      {total > 0 && parts.filter((p) => p.value > 0).map((p) => {
        const dash = (p.value / total) * circ;
        const el = <circle key={p.label} cx="50" cy="50" r={r} fill="none" stroke={p.color} strokeWidth="13" strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset={-acc} transform="rotate(-90 50 50)" />;
        acc += dash;
        return el;
      })}
      <text x="50" y="52" textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff">{total}</text>
      <text x="50" y="64" textAnchor="middle" fontSize="7" fill="#9aa0d0">{centerLabel}</text>
    </svg>
    <ul className="w-full space-y-1.5 text-sm">
      {parts.map((p) => <li key={p.label} className="flex items-center justify-between gap-3 text-indigo-100/85">
        <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: p.color }} />{p.label}</span>
        <b className="text-white">{p.value}</b>
      </li>)}
    </ul>
  </div>;
}

const dateLabel = (iso: string, language: string, withYear = false) =>
  new Date(iso).toLocaleDateString(language === "th" ? "th-TH" : "en-US", withYear ? { day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short" });

const portrait = (f: FiveStar) => getGameItemImageSrc(f.name, f.itemType, f.itemType === "character" ? "portrait" : "icon");

// One bar per 5-star: how many pulls it took. Colour = how deep into pity.
export function FiveStarTimeline({ rows, pool }: { rows: FiveStar[]; pool: string }) {
  const { t, language } = useLanguage();
  if (rows.length === 0) return <p className="py-10 text-center text-sm text-gray-500">{t("No 5★ in this view yet.", "ยังไม่มี 5★ ในช่วงที่เลือก")}</p>;
  const H = 180, MAX = 90;
  const settings = BANNER_PITY_SETTINGS[pool] ?? BANNER_PITY_SETTINGS.character_event;
  const colorOf = (f: FiveStar) => { const s = BANNER_PITY_SETTINGS[f.bannerType] ?? settings; return zoneColor(f.pity, s.softPityStart, s.maxPity); };
  const lines = [settings.softPityStart, settings.maxPity];
  return <div className="overflow-x-auto pb-2">
    <div className="inline-block min-w-full">
      <div className="relative flex items-end gap-2" style={{ height: H + 24 }}>
        {lines.map((v) => <div key={v} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-200/30" style={{ bottom: (v / MAX) * H }}><span className="absolute -top-4 left-0 text-[10px] text-amber-200/60">{v}</span></div>)}
        {rows.map((f) => <div key={f.id} className="z-10 flex w-12 shrink-0 flex-col items-center justify-end" title={`${f.name}\n${dateLabel(f.date, language, true)}\n${f.pity}${f.incomplete ? "+" : ""} ${t("pulls", "ครั้ง")}${f.outcome ? `\n${t(OUTCOME_META[f.outcome].en, OUTCOME_META[f.outcome].th)}` : ""}`}>
          <span className="mb-1 text-xs font-bold text-white">{f.pity}{f.incomplete ? "+" : ""}</span>
          <div className="w-8 rounded-t-md" style={{ height: Math.max(6, (f.pity / MAX) * H), background: colorOf(f), opacity: f.incomplete ? 0.5 : 1 }} />
        </div>)}
      </div>
      <div className="mt-2 flex gap-2">
        {rows.map((f) => <div key={f.id} className="flex w-12 shrink-0 flex-col items-center gap-1">
          <img src={portrait(f)} onError={hideBrokenGameImage} alt={f.name} loading="lazy" className="h-11 w-11 rounded-lg border-2 bg-gray-950 object-contain" style={{ borderColor: f.outcome ? OUTCOME_META[f.outcome].color : "rgba(255,255,255,.12)" }} />
          <span className="text-[10px] text-indigo-100/55">{dateLabel(f.date, language)}</span>
        </div>)}
      </div>
    </div>
  </div>;
}

export function FiveStarGallery({ rows }: { rows: FiveStar[] }) {
  const { t } = useLanguage();
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-gray-500">{t("No 5★ in this view yet.", "ยังไม่มี 5★ ในช่วงที่เลือก")}</p>;
  return <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
    {rows.map((f) => <li key={f.id} title={f.name} className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border-2 bg-gradient-to-b from-amber-400/25 to-gray-950" style={{ borderColor: f.outcome ? OUTCOME_META[f.outcome].color : "rgba(255,255,255,.15)" }}>
      <img src={portrait(f)} onError={hideBrokenGameImage} alt={f.name} loading="lazy" className="h-full w-full object-contain" />
      {f.outcome && <span className={`absolute right-1 top-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-tight shadow ${OUTCOME_META[f.outcome].badge}`}>{t(OUTCOME_META[f.outcome].en, OUTCOME_META[f.outcome].th)}</span>}
      <span className="absolute bottom-1 right-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-bold text-white">{f.pity}{f.incomplete ? "+" : ""}</span>
      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-4 text-[10px] text-white/90">{f.name}</span>
    </li>)}
  </ul>;
}

export function MonthlyBars({ wishes }: { wishes: StatWish[] }) {
  const { t } = useLanguage();
  const byMonth = new Map<string, number>();
  for (const w of wishes) { const key = w.obtained_at.slice(0, 7); byMonth.set(key, (byMonth.get(key) ?? 0) + 1); }
  const months = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12);
  if (months.length === 0) return <p className="py-6 text-center text-sm text-gray-500">{t("No wishes in this view.", "ไม่มีการสุ่มในช่วงที่เลือก")}</p>;
  const max = Math.max(...months.map(([, n]) => n));
  return <div className="flex h-44 items-end gap-2">
    {months.map(([key, n]) => <div key={key} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${key}: ${n}`}>
      <span className="text-[11px] font-semibold text-white">{n}</span>
      <div className="w-full rounded-t-md bg-gradient-to-t from-purple-700 to-purple-400" style={{ height: `${Math.max(4, (n / max) * 100)}px` }} />
      <span className="text-[10px] text-indigo-100/55">{key.slice(5)}/{key.slice(2, 4)}</span>
    </div>)}
  </div>;
}

export function Heatmap({ wishes }: { wishes: StatWish[] }) {
  const { t } = useLanguage();
  const day = (d: Date) => d.toLocaleDateString("sv-SE");
  const counts = new Map<string, number>();
  for (const w of wishes) { const k = day(new Date(w.obtained_at)); counts.set(k, (counts.get(k) ?? 0) + 1); }
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setDate(end.getDate() - (26 * 7 + ((end.getDay() + 6) % 7)));
  const cells = Array.from({ length: 27 * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const max = Math.max(1, ...cells.map((d) => counts.get(day(d)) ?? 0));
  const level = (n: number) => (n === 0 ? "bg-white/[.06]" : n / max <= 0.25 ? "bg-purple-500/40" : n / max <= 0.5 ? "bg-purple-500/65" : n / max <= 0.75 ? "bg-purple-400" : "bg-amber-300");
  return <div className="overflow-x-auto">
    <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]" aria-label={t("Wishes per day, last 6 months", "การสุ่มรายวัน 6 เดือนล่าสุด")}>
      {cells.map((d) => d > end ? <span key={d.getTime()} className="h-3 w-3" /> : <span key={d.getTime()} title={`${day(d)}: ${counts.get(day(d)) ?? 0}`} className={`h-3 w-3 rounded-[3px] ${level(counts.get(day(d)) ?? 0)}`} />)}
    </div>
  </div>;
}
