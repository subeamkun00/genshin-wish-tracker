import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { exportWishesCSV, exportWishesJSON } from "../lib/exportWishes";
import { BANNERS } from "../data/bannerHistory";
import { fetchCatalog, mergeBanners, type CatalogRow } from "../lib/bannerCatalog";
import { BANNER_PITY_SETTINGS } from "../lib/pity";
import { OUTCOME_META, analyzeWishes, type ManualPull, type Outcome, type StatWish } from "../lib/wishStats";
import { BigStat, Card, Donut, FiveStarGallery, FiveStarTimeline, Gauge, Heatmap, MonthlyBars } from "../components/StatsParts";

type GameAccount = { id: string; uid: string; nickname: string | null; server: string };

const POOL_LABEL: Record<string, { en: string; th: string }> = {
  character_event: { en: "Character", th: "ตัวละคร" },
  weapon_event: { en: "Weapon", th: "อาวุธ" },
  standard: { en: "Standard", th: "ถาวร" },
  chronicled_wish: { en: "Chronicled", th: "รวมคำอธิษฐาน" },
};
const PERIODS = [
  { id: "all", en: "All time", th: "ทั้งหมด" },
  { id: "30", en: "30 days", th: "30 วัน" },
  { id: "90", en: "90 days", th: "90 วัน" },
  { id: "365", en: "1 year", th: "1 ปี" },
];

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} aria-pressed={active} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${active ? "border-amber-300/60 bg-amber-400/15 text-amber-100" : "border-indigo-200/15 text-indigo-100/70 hover:border-indigo-200/40 hover:text-white"}`}>{children}</button>;
}

export default function Statistics() {
  const { t, language } = useLanguage();
  const { user } = useAuth();

  const [accounts, setAccounts] = useState<GameAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [wishes, setWishes] = useState<StatWish[]>([]);
  const [manual, setManual] = useState<ManualPull[]>([]);
  const [catalog, setCatalog] = useState<CatalogRow[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingWishes, setLoadingWishes] = useState(false);
  const [error, setError] = useState("");
  const [pool, setPool] = useState("all");
  const [period, setPeriod] = useState("all");

  useEffect(() => {
    void fetchCatalog().then(setCatalog);
  }, []);

  useEffect(() => {
    if (!user) { setLoadingAccounts(false); return; }
    const loadAccounts = async () => {
      setLoadingAccounts(true);
      setError("");
      const { data, error: queryError } = await supabase
        .from("game_accounts").select("id, uid, nickname, server").eq("user_id", user.id).order("created_at", { ascending: false });
      if (queryError) { setError(queryError.message); setAccounts([]); setLoadingAccounts(false); return; }
      const list = (data ?? []) as GameAccount[];
      setAccounts(list);
      const saved = localStorage.getItem(`selectedGameAccount:${user.id}`);
      const id = list.some((a) => a.id === saved) ? (saved as string) : list[0]?.id ?? "";
      setSelectedAccount(id);
      if (id) localStorage.setItem(`selectedGameAccount:${user.id}`, id);
      setLoadingAccounts(false);
    };
    void loadAccounts();
  }, [user]);

  const loadWishes = useCallback(async (accountId: string) => {
    setLoadingWishes(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("wish_history")
      .select("id, wish_id, item_name, item_type, rarity, banner_type, obtained_at, source, pity_count")
      .eq("game_account_id", accountId)
      .order("obtained_at", { ascending: false });
    if (queryError) { setError(queryError.message); setWishes([]); }
    else setWishes((data ?? []) as StatWish[]);

    // Results ticked on the Banners page. Older databases may not have every column yet.
    const columns = "item_name, item_type, rarity, banner_type, banner_key, rolls, created_at";
    const load = (select: string) => supabase.from("banner_pulls").select(select).eq("game_account_id", accountId);
    let { data: pulls, error: pullError } = await load(`${columns}, result, count_extra`);
    if (pullError) ({ data: pulls, error: pullError } = await load(`${columns}, result`));
    if (pullError) ({ data: pulls, error: pullError } = await load(columns));
    setManual(pullError ? [] : ((pulls ?? []) as unknown as Partial<ManualPull>[]).map((p) => ({
      item_name: p.item_name ?? "", item_type: p.item_type ?? "", rarity: p.rarity ?? 0, banner_type: p.banner_type ?? null,
      result: p.result ?? null, count_extra: !!p.count_extra,
      banner_key: p.banner_key ?? "", rolls: p.rolls ?? 0, created_at: p.created_at ?? "",
    })));
    setLoadingWishes(false);
  }, []);

  useEffect(() => {
    if (!selectedAccount) { setWishes([]); setManual([]); setLoadingWishes(false); return; }
    void loadWishes(selectedAccount);
  }, [selectedAccount, loadWishes]);

  const banners = useMemo(() => mergeBanners(BANNERS, catalog), [catalog]);
  const analysis = useMemo(() => analyzeWishes(wishes, banners, manual), [wishes, banners, manual]);

  const cutoff = period === "all" ? 0 : Date.now() - Number(period) * 86400000;
  const inView = (w: { banner_type: string; obtained_at: string }) => (pool === "all" || w.banner_type === pool) && Date.parse(w.obtained_at) >= cutoff;
  const viewWishes = useMemo(() => wishes.filter(inView), [wishes, pool, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const viewFive = useMemo(() => analysis.fiveStars.filter((f) => inView({ banner_type: f.bannerType, obtained_at: f.date })), [analysis, pool, period]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pulls spent on items that are only on the Banners page count towards the total too.
  const bannerOnly = viewFive.filter((f) => f.fromBanner);
  const total = viewWishes.length + bannerOnly.reduce((sum, f) => sum + f.pity, 0);
  const fourCount = viewWishes.filter((w) => w.rarity === 4).length;
  const threeCount = viewWishes.filter((w) => w.rarity === 3).length;
  const fiveRate = total ? (viewFive.length / total) * 100 : 0;
  const complete = viewFive.filter((f) => !f.incomplete);
  const avgPity = complete.length ? complete.reduce((s, f) => s + f.pity, 0) / complete.length : null;

  // 50/50 donut: weapon pool on its own, otherwise the character banners (different mechanics).
  const fiftyPool = pool === "weapon_event" ? "weapon_event" : "character_event";
  const fiftyCounts: Record<Outcome, number> = { won: 0, lost: 0, guaranteed: 0, radiance: 0 };
  const showFifty = pool === "all" || pool === "character_event" || pool === "weapon_event";
  if (showFifty) {
    for (const f of viewFive) if (f.bannerType === fiftyPool && f.outcome) fiftyCounts[f.outcome] += 1;
  }
  const decided = fiftyCounts.won + fiftyCounts.lost + fiftyCounts.radiance;
  const winRate = decided ? ((fiftyCounts.won + fiftyCounts.radiance) / decided) * 100 : null;

  const hasChronicled = wishes.some((w) => w.banner_type === "chronicled_wish");
  const gaugePools = ["character_event", "weapon_event", "standard", ...(hasChronicled ? ["chronicled_wish"] : [])];
  const nextNote = (p: string) => {
    const out = analysis.lastFiveStar[p]?.outcome;
    if (p !== "character_event" && p !== "weapon_event") return undefined;
    return out === "lost" ? t("Next 5★ is guaranteed", "5★ ใบหน้าการันตี") : out ? t("Next 5★ is 50/50", "5★ ใบหน้า 50/50") : undefined;
  };

  const info = accounts.find((a) => a.id === selectedAccount);
  const exportRows = () => wishes.map((w) => ({ id: w.id, item_name: w.item_name, item_type: w.item_type, rarity: w.rarity, banner_type: w.banner_type, obtained_at: w.obtained_at }));
  const handleAccountChange = (id: string) => { setSelectedAccount(id); if (user) localStorage.setItem(`selectedGameAccount:${user.id}`, id); };
  const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(language === "th" ? "th-TH" : "en-US", { day: "numeric", month: "short", year: "numeric" }) : "-");

  if (loadingAccounts) return <div className="flex min-h-[300px] items-center justify-center text-gray-400">{t("Loading accounts...", "กำลังโหลดบัญชี...")}</div>;

  const btn = "rounded-lg border border-indigo-200/20 bg-white/5 px-3.5 py-2 text-sm text-indigo-50 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50";
  const oldest = wishes[wishes.length - 1];

  return <div className="mx-auto max-w-6xl space-y-5 pb-8">
    <div className="flex flex-wrap items-center gap-3">
      <div className="rounded-xl bg-purple-500/15 p-3 text-purple-300"><BarChart3 size={26} /></div>
      <div className="min-w-0 flex-1">
        <h1>{t("Statistics", "สถิติ")}</h1>
        <p className="mt-1 text-sm text-indigo-100/60">{t("Your wish story: pity, 50/50 and when you wished.", "เรื่องราวการสุ่มของคุณ: พิตตี้ 50/50 และช่วงที่สุ่ม")}</p>
      </div>
      {accounts.length > 1 && <select value={selectedAccount} onChange={(e) => handleAccountChange(e.target.value)} aria-label={t("Game account", "บัญชีเกม")} className="rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white">{accounts.map((a) => <option key={a.id} value={a.id}>{a.nickname || "Traveler"} · {a.uid}</option>)}</select>}
      <button type="button" onClick={() => selectedAccount && void loadWishes(selectedAccount)} disabled={!selectedAccount || loadingWishes} className={btn}><RefreshCw size={14} className={`mr-1.5 inline ${loadingWishes ? "animate-spin" : ""}`} />{t("Refresh", "รีเฟรช")}</button>
      <button type="button" onClick={() => info && exportWishesCSV(exportRows(), info.uid)} disabled={!info || wishes.length === 0} className={btn}>CSV</button>
      <button type="button" onClick={() => info && exportWishesJSON(exportRows(), info.uid)} disabled={!info || wishes.length === 0} className={btn}>JSON</button>
    </div>

    {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

    {accounts.length === 0 ? <Card><p className="py-8 text-center text-gray-400">{t("Add a Genshin Impact account to view your statistics.", "เพิ่มบัญชี Genshin Impact เพื่อดูสถิติ")}</p></Card>
      : loadingWishes && wishes.length === 0 ? <p className="py-16 text-center text-gray-400">{t("Loading wish statistics...", "กำลังโหลดสถิติการสุ่ม...")}</p>
      : wishes.length === 0 && manual.length === 0 ? <Card><p className="py-8 text-center text-gray-400">{t("No wish history yet. Import your history on the Wish History page.", "ยังไม่มีประวัติการสุ่ม นำเข้าประวัติได้ที่หน้าประวัติการสุ่ม")}</p></Card>
      : <>
        <div className="space-y-2 rounded-xl border border-indigo-200/10 bg-[#0e1431]/60 p-3">
          <div className="flex flex-wrap gap-2">
            <Chip active={pool === "all"} onClick={() => setPool("all")}>{t("All banners", "ทุกตู้")}</Chip>
            {Object.keys(POOL_LABEL).map((p) => <Chip key={p} active={pool === p} onClick={() => setPool(p)}>{t(POOL_LABEL[p].en, POOL_LABEL[p].th)}</Chip>)}
          </div>
          <div className="flex flex-wrap gap-2">{PERIODS.map((p) => <Chip key={p.id} active={period === p.id} onClick={() => setPeriod(p.id)}>{t(p.en, p.th)}</Chip>)}</div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <BigStat label={t("Total wishes", "จำนวนการสุ่ม")} value={total.toLocaleString()} sub={`≈ ${(total * 160).toLocaleString()} ${t("primogems", "primogem")}`} />
          <BigStat label={t("5★ obtained", "5★ ที่ได้")} value={viewFive.length} sub={`${fiveRate.toFixed(2)}% ${t("of wishes", "ของการสุ่ม")}`} />
          <BigStat label={t("Average pity", "พิตตี้เฉลี่ย")} value={avgPity != null ? avgPity.toFixed(1) : "-"} sub={complete.length ? `${t("from", "จาก")} ${complete.length} ${t("5★", "5★")}` : t("not enough data", "ข้อมูลยังไม่พอ")} />
          <BigStat label={t("50/50 win rate", "อัตราชนะ 50/50")} value={winRate != null ? `${winRate.toFixed(0)}%` : "-"} sub={decided ? `${fiftyCounts.won + fiftyCounts.radiance}/${decided}` : t("no data", "ยังไม่มีข้อมูล")} />
        </div>

        <Card title={t("Your 5★ timeline", "ไทม์ไลน์ 5★ ของคุณ")} subtitle={t("Bar = pulls it took. Green early, gold in soft pity, red near guarantee. + means counted from the start of your history.", "แท่ง = จำนวนครั้งที่ใช้ เขียว = เร็ว ทอง = ซอฟต์พิตตี้ แดง = ใกล้การันตี เครื่องหมาย + คือนับจากต้นประวัติที่มี อาจน้อยกว่าความจริง")}>
          <FiveStarTimeline rows={[...viewFive].reverse()} pool={pool} />
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-indigo-100/60">
            {(Object.keys(OUTCOME_META) as Outcome[]).map((o) => <span key={o} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[4px] border-2" style={{ borderColor: OUTCOME_META[o].color }} />{t(OUTCOME_META[o].en, OUTCOME_META[o].th)}</span>)}
          </div>
        </Card>

        <div className="grid gap-5 lg:grid-cols-3">
          <Card title={t("Current pity", "พิตตี้ตอนนี้")} subtitle={t("Pulls since your last 5★ in each banner group.", "จำนวนครั้งตั้งแต่ 5★ ล่าสุดของแต่ละกลุ่มตู้")} className="lg:col-span-2">
            <div className={`grid gap-4 ${gaugePools.length > 3 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1 sm:grid-cols-3"}`}>
              {gaugePools.map((p) => <Gauge key={p} value={analysis.currentPity[p] ?? 0} max={BANNER_PITY_SETTINGS[p].maxPity} soft={BANNER_PITY_SETTINGS[p].softPityStart} label={t(POOL_LABEL[p].en, POOL_LABEL[p].th)} note={nextNote(p)} />)}
            </div>
          </Card>
          <Card title={t("50/50", "50/50")} subtitle={showFifty ? (fiftyPool === "weapon_event" ? t("Weapon banner", "ตู้อาวุธ") : t("Character banners", "ตู้ตัวละคร")) : undefined}>
            {showFifty && fiftyCounts.won + fiftyCounts.lost + fiftyCounts.guaranteed + fiftyCounts.radiance > 0
              ? <Donut centerLabel="5★" parts={(Object.keys(OUTCOME_META) as Outcome[]).map((o) => ({ value: fiftyCounts[o], color: OUTCOME_META[o].color, label: t(OUTCOME_META[o].en, OUTCOME_META[o].th) }))} />
              : <p className="py-10 text-center text-sm text-gray-500">{showFifty ? t("No 5★ with a known result yet.", "ยังไม่มี 5★ ที่รู้ผล") : t("50/50 applies to character and weapon banners.", "50/50 ใช้กับตู้ตัวละครและตู้อาวุธ")}</p>}
            {showFifty && <p className="mt-3 text-[11px] leading-4 text-indigo-100/45">{t("Worked out from the banners live on the day you pulled, plus the results you ticked on the Banners page.", "คำนวณจากตู้ที่เปิดอยู่ในวันที่สุ่มได้ รวมกับผลที่คุณติ๊กไว้ในหน้าตู้กิจกรรม")}</p>}
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card title={t("Wishes by month", "การสุ่มรายเดือน")}><MonthlyBars wishes={viewWishes} /></Card>
          <Card title={t("Wishing days", "วันที่สุ่ม")} subtitle={t("Last 6 months. Brighter = more wishes that day.", "6 เดือนล่าสุด ยิ่งสว่างยิ่งสุ่มเยอะ")}>
            <Heatmap wishes={wishes.filter((w) => pool === "all" || w.banner_type === pool)} />
          </Card>
        </div>

        <Card title={t("Rarity", "สัดส่วนระดับดาว")} subtitle={t("Base rates in game for the character banner: 5★ 0.6%, 4★ 5.1%.", "อัตราพื้นฐานในเกมของตู้ตัวละคร: 5★ 0.6% และ 4★ 5.1%")}>
          <div className="space-y-3">
            {[{ star: 5, n: viewFive.length, c: "bg-amber-300" }, { star: 4, n: fourCount, c: "bg-purple-400" }, { star: 3, n: threeCount, c: "bg-sky-400" }].map((r) => <div key={r.star}>
              <div className="mb-1 flex justify-between text-sm"><span className="font-semibold text-white">{r.star}★ <span className="font-normal text-indigo-100/60">{r.n.toLocaleString()}</span></span><span className="text-indigo-100/80">{total ? ((r.n / total) * 100).toFixed(2) : "0.00"}%</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${r.c}`} style={{ width: `${total ? (r.n / total) * 100 : 0}%` }} /></div>
            </div>)}
          </div>
        </Card>

        <Card title={t("Recent 5★", "5★ ล่าสุด")} subtitle={t("Number = pulls it took. Border and label = how you got it.", "ตัวเลข = จำนวนครั้งที่ใช้ ขอบและป้าย = ได้มาแบบไหน")}>
          <FiveStarGallery rows={[...viewFive].reverse().slice(0, 12)} />
        </Card>

        <p className="text-center text-xs text-indigo-100/45">
          {t("History from", "ประวัติตั้งแต่")} {fmtDate(oldest?.obtained_at)} {t("to", "ถึง")} {fmtDate(wishes[0]?.obtained_at)} · {wishes.length.toLocaleString()} {t("wishes", "รายการ")} ({wishes.filter((w) => w.source === "import").length.toLocaleString()} {t("imported", "นำเข้า")}, {wishes.filter((w) => w.source === "manual").length.toLocaleString()} {t("manual", "เพิ่มเอง")}){bannerOnly.length > 0 && ` · ${t("plus", "และ")} ${bannerOnly.length} ${t("5★ from the Banners page", "5★ จากหน้าตู้กิจกรรม")}`}
        </p>
      </>}
  </div>;
}
