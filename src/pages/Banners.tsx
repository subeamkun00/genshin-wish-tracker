import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Gift, LayoutGrid, List, Plus, Search, ChartNoAxesCombined } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { BANNERS, type BannerKind, type HistoryBanner } from "../data/bannerHistory";
import { fetchCatalog, fetchIsAdmin, mergeBanners, type CatalogRow } from "../lib/bannerCatalog";
import { BannerEditor, PhaseCreator } from "../components/BannerAdmin";
import { type BannerPull, type PullAccount } from "../components/BannerPulls";
import PullStats from "../components/PullStats";
import { BannerCard, BannerDialog, BannerRow, KIND_STYLE, fmtRange, statusOf } from "../components/BannerViews";

const KIND_ORDER: Record<BannerKind, number> = { character_event: 0, weapon_event: 1, chronicled_wish: 2 };
const versionCompare = (a: string, b: string) => {
  const [a1, a2] = a.split(".").map(Number);
  const [b1, b2] = b.split(".").map(Number);
  return a1 - b1 || a2 - b2;
};

type Rec = "all" | "recorded" | "unrecorded";
type Group = { version: string; phases: { phase: number; items: HistoryBanner[] }[] };

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} aria-pressed={active} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${active ? "border-amber-300/60 bg-amber-400/15 text-amber-100" : "border-indigo-200/15 text-indigo-100/70 hover:border-indigo-200/40 hover:text-white"}`}>{children}</button>;
}

export default function Banners() {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [accounts, setAccounts] = useState<PullAccount[]>([]);
  const [pulls, setPulls] = useState<BannerPull[]>([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"all" | BannerKind>("all");
  const [rec, setRec] = useState<Rec>("all");
  const [sort, setSort] = useState<"desc" | "asc">("desc");
  const [year, setYear] = useState("all");
  const [view, setView] = useState<"gallery" | "compact">(() => (localStorage.getItem("gw-banners-view") === "compact" ? "compact" : "gallery"));
  const [showStats, setShowStats] = useState(false);
  const [custom, setCustom] = useState<CatalogRow[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<HistoryBanner | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);

  // Built-in banners plus whatever an admin added or corrected in the database.
  const banners = useMemo(() => mergeBanners(BANNERS, custom), [custom]);
  const years = useMemo(() => [...new Set(banners.map((b) => b.start?.slice(0, 4)).filter((y): y is string => !!y))].sort().reverse(), [banners]);
  const bannerDates = useMemo(() => Object.fromEntries(banners.map((b) => [b.key, b.start])), [banners]);
  const bannerTitles = useMemo(() => Object.fromEntries(banners.map((b) => [b.key, `${b.title} · ${b.version} ${t("Phase", "เฟส")} ${b.phase}`])), [banners, t]);

  const loadCatalog = useCallback(async () => { setCustom(await fetchCatalog()); }, []);

  const loadPulls = useCallback(async () => {
    if (!user) return;
    const columns = "id, banner_key, item_name, item_type, rarity, rolls, game_account_id, created_at";
    const load = (select: string) => supabase.from("banner_pulls").select(select).not("banner_key", "is", null).order("created_at", { ascending: false });
    let { data, error: queryError } = await load(`${columns}, result, count_extra`);
    // If a newer column is not added yet, still show the records.
    if (queryError) ({ data, error: queryError } = await load(`${columns}, result`));
    if (queryError) ({ data, error: queryError } = await load(columns));
    if (queryError) setError(queryError.message);
    else { setError(""); setPulls((data ?? []) as unknown as BannerPull[]); }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    supabase.from("game_accounts").select("id, uid, nickname").eq("user_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setAccounts((data ?? []) as PullAccount[]));
    void loadPulls();
    void loadCatalog();
    void fetchIsAdmin(user.id).then(setIsAdmin);
  }, [user, loadPulls, loadCatalog]);

  const pullsByKey = useMemo(() => {
    const map = new Map<string, BannerPull[]>();
    for (const p of pulls) map.set(p.banner_key, [...(map.get(p.banner_key) ?? []), p]);
    return map;
  }, [pulls]);

  const today = new Date().toISOString().slice(0, 10);
  const filtersActive = search.trim() !== "" || kind !== "all" || rec !== "all" || year !== "all";
  const liveBanners = useMemo(() => banners.filter((b) => statusOf(b, today) === "live"), [banners, today]);
  const liveVersion = liveBanners[0]?.version;

  const groups = useMemo<Group[]>(() => {
    const q = search.trim().toLowerCase();
    const dir = sort === "desc" ? -1 : 1;
    const ordered = [...banners].sort((x, y) => dir * (versionCompare(x.version, y.version) || x.phase - y.phase) || KIND_ORDER[x.kind] - KIND_ORDER[y.kind]);
    const result: Group[] = [];
    for (const b of ordered) {
      if (kind !== "all" && b.kind !== kind) continue;
      if (year !== "all" && b.start?.slice(0, 4) !== year) continue;
      if (rec === "recorded" && !pullsByKey.has(b.key)) continue;
      if (rec === "unrecorded" && pullsByKey.has(b.key)) continue;
      if (q && !`${b.title} ${b.featured.join(" ")}`.toLowerCase().includes(q)) continue;
      let group = result[result.length - 1];
      if (!group || group.version !== b.version) { group = { version: b.version, phases: [] }; result.push(group); }
      let phase = group.phases[group.phases.length - 1];
      if (!phase || phase.phase !== b.phase) { phase = { phase: b.phase, items: [] }; group.phases.push(phase); }
      phase.items.push(b);
    }
    return result;
  }, [banners, search, kind, rec, sort, year, pullsByKey]);

  const changeView = (v: "gallery" | "compact") => { setView(v); localStorage.setItem("gw-banners-view", v); };
  const goTo = (version: string) => document.getElementById(`v-${version}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const openBanner = openKey ? banners.find((b) => b.key === openKey) : undefined;
  const field = "rounded-lg border border-gray-700 bg-gray-950 px-3 py-2.5 text-sm text-white outline-none focus:border-purple-500";
  const open = (b: HistoryBanner) => () => setOpenKey(b.key);

  return <div className="mx-auto max-w-6xl space-y-5 pb-6">
    <div className="flex flex-wrap items-center gap-3">
      <div className="rounded-xl bg-purple-500/15 p-3 text-purple-300"><Gift size={26}/></div>
      <div className="min-w-0 flex-1">
        <h1>{t("Banners", "ตู้กิจกรรม")}</h1>
        <p className="mt-1 text-sm text-indigo-100/60">{t("Every banner from version 1.0. Tap one to record what you got and in how many rolls.", "ตู้ทั้งหมดตั้งแต่เวอร์ชัน 1.0 กดที่ตู้เพื่อบันทึกว่าได้อะไรมาในกี่โรล")}</p>
      </div>
      {isAdmin && <button type="button" onClick={() => setCreating(true)} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-500"><Plus size={16}/>{t("Add banners", "เพิ่มตู้ใหม่")}</button>}
      <button type="button" onClick={() => setShowStats(true)} className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-indigo-200/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-indigo-50 transition hover:bg-white/10"><ChartNoAxesCombined size={16}/>{t("My stats", "สถิติที่บันทึก")}{pulls.length > 0 && <span className="rounded-md bg-amber-400/15 px-1.5 text-xs text-amber-200">{pulls.length}</span>}</button>
    </div>

    {showStats && user && <PullStats pulls={pulls} accounts={accounts} userId={user.id} bannerTitles={bannerTitles} bannerDates={bannerDates} onClose={() => setShowStats(false)} />}
    {creating && <PhaseCreator onClose={() => setCreating(false)} onSaved={loadCatalog} />}
    {editing && <BannerEditor banner={editing} onClose={() => setEditing(null)} onSaved={loadCatalog} />}
    {openBanner && user && <BannerDialog b={openBanner} mine={pullsByKey.get(openBanner.key) ?? []} today={today} userId={user.id} accounts={accounts} isAdmin={isAdmin} onClose={() => setOpenKey(null)} onEdit={() => setEditing(openBanner)} onChanged={loadPulls} />}

    {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    {accounts.length === 0 && <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">{t("Add a game account first to record items.", "เพิ่มบัญชีเกมก่อนจึงจะบันทึกได้")}</p>}

    {!filtersActive && liveBanners.length > 0 && <section className="rounded-2xl border border-amber-300/30 bg-gradient-to-br from-amber-400/10 to-transparent p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold text-amber-100">{t("Live now", "กำลังเปิดตอนนี้")}</h2>
        <p className="text-xs text-indigo-100/60">{t("Version", "เวอร์ชัน")} {liveBanners[0].version} · {t("Phase", "เฟส")} {liveBanners[0].phase} · {fmtRange(liveBanners[0], language)}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {liveBanners.map((b) => <BannerCard key={b.key} b={b} mine={pullsByKey.get(b.key) ?? []} today={today} onOpen={open(b)} highlight />)}
      </div>
    </section>}

    <div className="space-y-3 rounded-xl border border-indigo-200/10 bg-[#0e1431]/60 p-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-[200px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"/>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search character or weapon", "ค้นหาตัวละครหรืออาวุธ")} className={`${field} w-full pl-9`}/>
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value as "desc" | "asc")} className={field} aria-label={t("Sort by date", "เรียงตามวันที่")}>
          <option value="desc">{t("Newest first", "ใหม่ไปเก่า")}</option>
          <option value="asc">{t("Oldest first", "เก่าไปใหม่")}</option>
        </select>
        <select value={year} onChange={(e) => setYear(e.target.value)} className={field} aria-label={t("Year", "ปี")}>
          <option value="all">{t("All years", "ทุกปี")}</option>
          {years.map((y) => <option key={y} value={y}>{language === "th" ? Number(y) + 543 : y}</option>)}
        </select>
        <div className="inline-flex rounded-lg border border-gray-700 p-0.5" role="group" aria-label={t("View", "มุมมอง")}>
          <button type="button" onClick={() => changeView("gallery")} aria-pressed={view === "gallery"} title={t("Gallery", "แกลเลอรี")} className={`rounded-md p-2 ${view === "gallery" ? "bg-purple-600 text-white" : "text-gray-400 hover:text-white"}`}><LayoutGrid size={16}/></button>
          <button type="button" onClick={() => changeView("compact")} aria-pressed={view === "compact"} title={t("Compact list", "รายการกะทัดรัด")} className={`rounded-md p-2 ${view === "compact" ? "bg-purple-600 text-white" : "text-gray-400 hover:text-white"}`}><List size={16}/></button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Chip active={kind === "all"} onClick={() => setKind("all")}>{t("All", "ทั้งหมด")}</Chip>
        {(Object.keys(KIND_STYLE) as BannerKind[]).map((k) => <Chip key={k} active={kind === k} onClick={() => setKind(k)}>{t(KIND_STYLE[k].en, KIND_STYLE[k].th)}</Chip>)}
        <span className="mx-1 hidden w-px bg-indigo-200/15 sm:block" />
        <Chip active={rec === "recorded"} onClick={() => setRec(rec === "recorded" ? "all" : "recorded")}>{t("Recorded", "บันทึกแล้ว")}</Chip>
        <Chip active={rec === "unrecorded"} onClick={() => setRec(rec === "unrecorded" ? "all" : "unrecorded")}>{t("Not recorded", "ยังไม่ได้บันทึก")}</Chip>
      </div>
    </div>

    {groups.length > 0 && <div className="sticky top-14 z-20 -mx-3 flex items-center gap-2 overflow-x-auto border-b border-indigo-200/10 bg-[#0b1028]/90 px-3 py-2 backdrop-blur sm:-mx-5 sm:px-5 md:top-0 lg:-mx-6 lg:px-6" aria-label={t("Jump to version", "ไปที่เวอร์ชัน")}>
      {liveVersion && groups.some((g) => g.version === liveVersion) && <button type="button" onClick={() => goTo(liveVersion)} className="shrink-0 rounded-full bg-green-500/90 px-3 py-1 text-xs font-bold text-white">{t("Go to live", "ไปตู้ปัจจุบัน")}</button>}
      {groups.map((g) => <button key={g.version} type="button" onClick={() => goTo(g.version)} className="shrink-0 rounded-full border border-indigo-200/15 px-3 py-1 text-xs font-semibold text-indigo-100/80 hover:border-amber-300/50 hover:text-white">{g.version}</button>)}
    </div>}

    {groups.length === 0 && <p className="py-10 text-center text-sm text-gray-500">{t("No banners match.", "ไม่พบตู้ที่ตรงกับเงื่อนไข")}</p>}

    {groups.map((g) => <section key={g.version} id={`v-${g.version}`} className="scroll-mt-28 space-y-4" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 600px" }}>
      <h2 className="text-2xl font-bold text-white">{t("Version", "เวอร์ชัน")} {g.version}</h2>
      {view === "gallery"
        ? g.phases.map((p) => <div key={p.phase} className="space-y-2">
          <p className="text-sm font-semibold text-indigo-100/70">{t("Phase", "เฟส")} {p.phase}{p.items[0].start ? ` · ${fmtRange(p.items[0], language)}` : ""}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {p.items.map((b) => <BannerCard key={b.key} b={b} mine={pullsByKey.get(b.key) ?? []} today={today} onOpen={open(b)} />)}
          </div>
        </div>)
        : <div className="space-y-2">{g.phases.flatMap((p) => p.items).map((b) => <BannerRow key={b.key} b={b} mine={pullsByKey.get(b.key) ?? []} today={today} onOpen={open(b)} />)}</div>}
    </section>)}
  </div>;
}
