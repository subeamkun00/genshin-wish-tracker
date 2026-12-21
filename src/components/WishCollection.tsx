import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { RefreshCw, Search, Star, Trophy, UserRound, Sword, CalendarDays } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { getGameItemImageSrc, getGameItemFallbackSrc } from "../lib/gameImages";

import { useLanguage } from "../contexts/LanguageContext";
type CollectionKind = "character" | "weapon";

type GameAccount = {
  id: string;
  uid: string;
  nickname: string | null;
  server: string | null;
};

type Wish = {
  id: string;
  item_name: string;
  item_type: string;
  rarity: number;
  obtained_at: string;
  banner_type: string;
  pity_count?: number | null;
  rolls?: number;
  extra?: boolean;
};

type CollectionEntry = {
  name: string;
  rarity: number;
  count: number;
  latestDate: string;
  firstDate: string;
  banners: Set<string>;
  rolls: number[];
};

const BANNER_LABELS: Record<string, string> = {
  character_event: "Character Event",
  weapon_event: "Weapon Event",
  standard: "Standard",
  chronicled_wish: "Chronicled Wish",
};

type ManualPullRow = {
  id: string; item_name: string; item_type: string; rarity: number; rolls: number; created_at: string; banner_type: string | null; count_extra?: boolean | null;
};

// Manual "got it in N rolls" records from the Banners page. Merged into the collection only,
// never into wish history. If the table is not set up yet, the collection still works.
async function fetchManualPulls(accountId: string): Promise<Wish[]> {
  const columns = "id, item_name, item_type, rarity, rolls, created_at, banner_type";
  const load = (select: string) => supabase.from("banner_pulls").select(select).eq("game_account_id", accountId);
  let { data, error } = await load(`${columns}, count_extra`);
  if (error) ({ data, error } = await load(columns)); // count_extra column not added yet
  if (error || !data) return [];
  return (data as unknown as ManualPullRow[]).map((row) => ({
    id: `manual-${row.id}`, item_name: row.item_name, item_type: row.item_type, rarity: row.rarity,
    obtained_at: row.created_at, banner_type: row.banner_type ?? "", rolls: row.rolls, extra: !!row.count_extra,
  }));
}

// A manual record is usually an item that is also in the imported history. Count it once: attach the
// manual rolls to the matching imported wish. Only a record with no matching imported wish counts as an
// extra copy (for example something you got before your import window).
function combineWithManual(wishes: Wish[], manual: Wish[]): Wish[] {
  const merged = wishes.map((w) => ({ ...w }));
  const taken = new Set<number>();
  const extra: Wish[] = [];
  const norm = (s: string | null | undefined) => (s ?? "").trim().toLocaleLowerCase();

  for (const m of manual) {
    // Ticked "extra copy": always its own copy, never merged with an imported wish.
    if (m.extra) { extra.push(m); continue; }
    let best = -1;
    let bestScore = Infinity;
    merged.forEach((w, i) => {
      if (taken.has(i) || norm(w.item_name) !== norm(m.item_name) || norm(w.item_type) !== norm(m.item_type) || w.rarity !== m.rarity) return;
      // Best: same banner type and same pity. Then same pity, then same banner type, then any.
      const samePity = w.pity_count != null && w.pity_count === m.rolls;
      const sameBanner = !!m.banner_type && w.banner_type === m.banner_type;
      const score = samePity && sameBanner ? 0 : samePity ? 1 : sameBanner ? 2 : 3;
      if (score < bestScore) { best = i; bestScore = score; }
    });
    if (best >= 0) {
      taken.add(best);
      merged[best].rolls = m.rolls;
    } else extra.push(m);
  }
  return [...merged, ...extra];
}

function CharacterPortrait({ name }: { name: string }) {
  return (
    <div className="flex h-32 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-purple-400/20 bg-gradient-to-b from-purple-500/20 to-gray-950">
      <img
        src={getGameItemImageSrc(name, "character", "portrait")}
        onError={(event) => {
          event.currentTarget.onerror = null;
          event.currentTarget.src = getGameItemFallbackSrc(name, "character");
        }}
        alt={`${name} character artwork`}
        loading="lazy"
        className="h-full w-full object-contain"
      />
    </div>
  );
}

export default function WishCollection({ kind }: { kind: CollectionKind }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isCharacter = kind === "character";
  const title = isCharacter ? t("Character Collection", "คอลเลกชันตัวละคร") : t("Weapon Collection", "คอลเลกชันอาวุธ");
  const [accounts, setAccounts] = useState<GameAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [pulls, setPulls] = useState<Wish[]>([]);
  const [search, setSearch] = useState("");
  const [rarityFilter, setRarityFilter] = useState("all");
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingWishes, setLoadingWishes] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadAccounts = async () => {
      if (!user) {
        setAccounts([]);
        setSelectedAccount("");
        setLoadingAccounts(false);
        return;
      }
      setLoadingAccounts(true);
      const { data, error: queryError } = await supabase
        .from("game_accounts")
        .select("id, uid, nickname, server")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (!active) return;
      if (queryError) {
        setError(queryError.message);
        setAccounts([]);
        setSelectedAccount("");
      } else {
        const list = (data ?? []) as GameAccount[];
        setAccounts(list);
        const saved = localStorage.getItem(`selectedGameAccount:${user.id}`);
        const next = list.some((account) => account.id === saved)
          ? saved!
          : list[0]?.id ?? "";
        setSelectedAccount(next);
        if (next) localStorage.setItem(`selectedGameAccount:${user.id}`, next);
      }
      setLoadingAccounts(false);
    };
    void loadAccounts();
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    let active = true;
    const loadWishes = async () => {
      if (!selectedAccount) {
        setWishes([]);
        setPulls([]);
        setLoadingWishes(false);
        return;
      }
      setLoadingWishes(true);
      setError("");
      const { data, error: queryError } = await supabase
        .from("wish_history")
        .select("id, item_name, item_type, rarity, obtained_at, banner_type, pity_count")
        .eq("game_account_id", selectedAccount)
        .order("obtained_at", { ascending: false });
      const manual = await fetchManualPulls(selectedAccount);
      if (!active) return;
      setPulls(manual);
      if (queryError) {
        setError(queryError.message);
        setWishes([]);
      } else {
        setWishes((data ?? []) as Wish[]);
      }
      setLoadingWishes(false);
    };
    void loadWishes();
    return () => { active = false; };
  }, [selectedAccount]);

  const combined = useMemo(() => combineWithManual(wishes, pulls), [wishes, pulls]);

  const collection = useMemo(() => {
    const grouped = new Map<string, CollectionEntry>();
    for (const wish of combined) {
      if ((wish.item_type ?? "").toLowerCase() !== kind) continue;
      const name = (wish.item_name ?? "").trim();
      if (!name) continue;
      const key = name.toLocaleLowerCase();
      const existing = grouped.get(key);
      const date = wish.obtained_at;
      if (existing) {
        existing.count += 1;
        if (wish.rolls) existing.rolls.push(wish.rolls);
        if (new Date(date).getTime() > new Date(existing.latestDate).getTime()) {
          existing.latestDate = date;
          existing.rarity = wish.rarity;
        }
        if (new Date(date).getTime() < new Date(existing.firstDate).getTime()) {
          existing.firstDate = date;
        }
        if (wish.banner_type) existing.banners.add(wish.banner_type);
      } else {
        grouped.set(key, {
          name,
          rarity: wish.rarity,
          count: 1,
          latestDate: date,
          firstDate: date,
          banners: new Set(wish.banner_type ? [wish.banner_type] : []),
          rolls: wish.rolls ? [wish.rolls] : [],
        });
      }
    }
    return [...grouped.values()].sort((a, b) =>
      b.rarity - a.rarity || a.name.localeCompare(b.name)
    );
  }, [combined, kind]);

  const filtered = useMemo(() => collection.filter((entry) => {
    const matchesSearch = entry.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
    const matchesRarity = rarityFilter === "all" || String(entry.rarity) === rarityFilter;
    return matchesSearch && matchesRarity;
  }), [collection, search, rarityFilter]);

  const totalCopies = collection.reduce((sum, entry) => sum + entry.count, 0);
  const fiveStarCount = collection.filter((entry) => entry.rarity === 5).length;
  const fourStarCount = collection.filter((entry) => entry.rarity === 4).length;
  const selectedInfo = accounts.find((account) => account.id === selectedAccount);

  const refresh = async () => {
    if (!selectedAccount) return;
    setLoadingWishes(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("wish_history")
      .select("id, item_name, item_type, rarity, obtained_at, banner_type, pity_count")
      .eq("game_account_id", selectedAccount)
      .order("obtained_at", { ascending: false });
    if (queryError) setError(queryError.message);
    else setWishes((data ?? []) as Wish[]);
    setPulls(await fetchManualPulls(selectedAccount));
    setLoadingWishes(false);
  };

  if (loadingAccounts) {
    return <div className="flex min-h-[300px] items-center justify-center text-gray-400">{t('Loading accounts...', 'กำลังโหลดบัญชี...')}</div>;
  }

  return (
    <div className="space-y-6 p-4 text-white sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-purple-500/15 p-3 text-purple-300">
            {isCharacter ? <UserRound size={26} /> : <Sword size={26} />}
          </div>
          <div>
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="mt-1 text-sm text-gray-400">{t('Items recorded in your imported and manual wish history.', 'ไอเทมจากประวัติการสุ่มที่นำเข้าและเพิ่มด้วยตนเอง')}</p>
          </div>
        </div>
        <button onClick={refresh} disabled={!selectedAccount || loadingWishes} className="flex items-center justify-center gap-2 rounded-lg border border-gray-700 bg-gray-900 px-4 py-2.5 text-sm hover:bg-gray-800 disabled:opacity-50">
          <RefreshCw size={16} className={loadingWishes ? "animate-spin" : ""} /> {t('Refresh', 'รีเฟรช')}
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}

      <section className="rounded-xl border border-gray-800 bg-gray-900 p-5">
        <label className="mb-2 block text-sm text-gray-400">{t('Select Game Account', 'เลือกบัญชีเกม')}</label>
        <select value={selectedAccount} onChange={(event) => {
          const id = event.target.value;
          setSelectedAccount(id);
          if (user) localStorage.setItem(`selectedGameAccount:${user.id}`, id);
        }} className="w-full rounded-lg border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none focus:border-purple-500">
          {accounts.length === 0 && <option value="">{t('No game account', 'ไม่มีบัญชีเกม')}</option>}
          {accounts.map((account) => <option key={account.id} value={account.id}>{account.nickname || "Genshin Account"} - {account.uid}</option>)}
        </select>
        {selectedInfo && <p className="mt-2 text-xs text-gray-500">UID: {selectedInfo.uid} · Server: {selectedInfo.server || "Unknown"}</p>}
      </section>

      {accounts.length === 0 ? (
        <section className="rounded-xl border border-gray-800 bg-gray-900 p-10 text-center">
          <p className="text-lg font-semibold">{t('No Game Account Found', 'ไม่พบบัญชีเกม')}</p>
          <p className="mt-2 text-sm text-gray-400">{t("Add a Genshin account before viewing your collection.", "กรุณาเพิ่มบัญชี Genshin ก่อนดูคอลเลกชัน")}</p>
        </section>
      ) : loadingWishes ? (
        <div className="flex min-h-[250px] items-center justify-center text-gray-400">{t("Loading collection...", "กำลังโหลดคอลเลกชัน...")}</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryCard label={`Unique ${isCharacter ? "Characters" : "Weapons"}`} value={collection.length} icon={<Trophy size={20} />} />
            <SummaryCard label={t("5★ Items", "ไอเทม 5★")} value={fiveStarCount} icon={<Star size={20} />} />
            <SummaryCard label={t("Total Obtained", "จำนวนที่ได้รับทั้งหมด")} value={totalCopies} icon={<CalendarDays size={20} />} />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-gray-800 bg-gray-900 p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${isCharacter ? "characters" : "weapons"}...`} className="w-full rounded-lg border border-gray-700 bg-gray-950 py-2.5 pl-10 pr-3 text-sm text-white outline-none focus:border-purple-500" />
            </div>
            <select value={rarityFilter} onChange={(event) => setRarityFilter(event.target.value)} className="rounded-lg border border-gray-700 bg-gray-950 px-4 py-2.5 text-sm text-white outline-none focus:border-purple-500">
              <option value="all">{t('All Rarities', 'ทุกระดับดาว')}</option>
              <option value="5">{t('5 Star', '5 ดาว')}</option>
              <option value="4">{t('4 Star', '4 ดาว')}</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <section className="rounded-xl border border-gray-800 bg-gray-900 p-10 text-center">
              <p className="font-semibold">No matching items</p>
              <p className="mt-2 text-sm text-gray-400">Try changing the search or rarity filter, or import more wish history.</p>
            </section>
          ) : (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((entry) => (
                <article key={entry.name.toLocaleLowerCase()} className="rounded-xl border border-gray-800 bg-gray-900 p-4 transition hover:border-purple-500/50">
                  <div className="flex items-start gap-3">
                    {isCharacter ? (
                      <CharacterPortrait key={entry.name} name={entry.name} />
                    ) : (
                      <div className="flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-purple-400/20 bg-gray-950 p-2">
                        <img
                          src={getGameItemImageSrc(entry.name, "weapon", "icon")}
                          alt={entry.name}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex items-center gap-1">
                        {Array.from({ length: entry.rarity }, (_, index) => <Star key={index} size={13} className={entry.rarity === 5 ? "fill-yellow-400 text-yellow-400" : "fill-purple-400 text-purple-400"} />)}
                      </div>
                      <h2 className="break-words font-semibold text-white">{entry.name}</h2>
                      <p className="mt-1 text-xs text-gray-500">{entry.rarity}★ {isCharacter ? "Character" : "Weapon"}</p>
                      <span className="mt-3 inline-flex rounded-lg bg-purple-500/15 px-3 py-1.5 text-sm font-semibold text-purple-300">×{entry.count}</span>
                      {entry.rolls.length > 0 && <p className="mt-2 text-xs text-amber-200/80">{t("Got in", "ได้ใน")} {entry.rolls.join(", ")} {t("rolls", "โรล")}</p>}
                    </div>
                  </div>
                  <div className="mt-4 space-y-2 border-t border-gray-800 pt-3 text-xs text-gray-400">
                    <p>First obtained: <span className="text-gray-200">{formatDate(entry.firstDate)}</span></p>
                    <p>Latest obtained: <span className="text-gray-200">{formatDate(entry.latestDate)}</span></p>
                    <p className="truncate" title={[...entry.banners].map((banner) => BANNER_LABELS[banner] || banner).join(", ")}>Banner: <span className="text-gray-300">{[...entry.banners].map((banner) => BANNER_LABELS[banner] || banner).join(", ") || "Unknown"}</span></p>
                  </div>
                </article>
              ))}
            </section>
          )}
          <p className="text-xs text-gray-500">Showing {filtered.length} of {collection.length} unique items · {fourStarCount} unique 4★ items.</p>
        </>
      )}
    </div>
  );
}

function SummaryCard({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-800 bg-gray-900 p-5">
      <div className="rounded-lg bg-purple-500/15 p-3 text-purple-300">{icon}</div>
      <div><p className="text-sm text-gray-400">{label}</p><p className="mt-1 text-2xl font-bold text-white">{value.toLocaleString()}</p></div>
    </div>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
