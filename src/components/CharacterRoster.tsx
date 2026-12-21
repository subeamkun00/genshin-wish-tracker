import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { getGameItemImageSrc, hideBrokenGameImage } from "../lib/gameImages";
import { CHARACTERS } from "../data/characters";
import AddOwned, { REASONS } from "./AddOwned";
import ItemAdmin from "./ItemAdmin";
import { fetchIsAdmin } from "../lib/bannerCatalog";
import CharacterFilters, { matchesFilters, type Selected } from "./CharacterFilters";
import { WEAPONS } from "../data/weapons";
import { WEAPON_INFO } from "../data/weaponInfo";
import WeaponFilters, { matchesWeapon, NO_WEAPON_FILTER, WEAPON_THAI } from "./WeaponFilters";

const RARITY_BG: Record<number, string> = { 5: "from-amber-800 to-amber-500", 4: "from-violet-900 to-violet-500", 3: "from-sky-900 to-sky-600" };

type Kind = "character" | "weapon";

// ชื่อไฟล์รูปบางตัวสะกดต่างจากชื่อในประวัติสุ่ม
const DISPLAY: Record<string, string> = { "Sangonomiya Kokom": "Sangonomiya Kokomi", "adefall's Splendor": "Jadefall's Splendor" };
const norm = (name: string) => {
  const key = name.trim().toLowerCase();
  const alias: Record<string, string> = { kokomi: "sangonomiya kokom", "sangonomiya kokomi": "sangonomiya kokom", raiden: "raiden shogun", childe: "tartaglia", yae: "yae miko", "jadefall's splendor": "adefall's splendor" };
  return (alias[key] ?? key).replace(/[^\p{L}\p{N}]/gu, "");
};

async function fetchNames(table: "wish_history" | "banner_pulls", accountId: string, kind: Kind) {
  const names: string[] = [];
  // Supabase ส่งได้จำกัดต่อครั้ง จึงดึงทีละ 1,000 แถว
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select("item_name, item_type")
      .eq("game_account_id", accountId).order("id").range(from, from + 999);
    if (error) throw error;
    for (const row of data) if (row.item_type?.toLowerCase() === kind) names.push(norm(row.item_name));
    if (data.length < 1000) return names;
  }
}

function readTicks(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch { return []; }
}

function readNotes(key: string): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" ? (value as Record<string, string>) : {};
  } catch { return {}; }
}

export default function CharacterRoster({ kind = "character" }: { kind?: Kind }) {
  const isWeapon = kind === "weapon";
  // อาวุธเรียงจาก 5 ดาวลงไป
  const items = isWeapon ? [...WEAPONS].sort((a, b) => (WEAPON_INFO[b]?.rarity ?? 0) - (WEAPON_INFO[a]?.rarity ?? 0)) : CHARACTERS;
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [weaponFilter, setWeaponFilter] = useState(NO_WEAPON_FILTER);
  const [accounts, setAccounts] = useState<{ id: string; uid: string; nickname: string | null }[]>([]);
  const [accountId, setAccountId] = useState("");
  const [loaded, setLoaded] = useState({ id: "", names: new Set<string>(), failed: false });
  const [, setSavedAt] = useState(0); // วาดใหม่หลังบันทึก
  const [filter, setFilter] = useState<"all" | "owned" | "missing">("all");
  const [selected, setSelected] = useState<Selected>({});
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const storageKey = accountId ? `gw-owned-${kind}s:${user?.id}:${accountId}` : "";
  const accountKey = `selectedGameAccount:${user?.id}`;

  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      const { data, error: e } = await supabase.from("game_accounts").select("id, uid, nickname").eq("user_id", user.id).order("created_at", { ascending: false });
      if (!active) return;
      if (e) return setError(e.message);
      setAccounts(data);
      const saved = localStorage.getItem(accountKey);
      setAccountId(data.some((a) => a.id === saved) ? saved! : data[0]?.id ?? "");
    };
    void load();
    window.addEventListener("gw-account-changed", load);
    return () => { active = false; window.removeEventListener("gw-account-changed", load); };
  }, [user, accountKey]);

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    Promise.allSettled([fetchNames("wish_history", accountId, kind), fetchNames("banner_pulls", accountId, kind)]).then(([wishes, manual]) => {
      if (!active) return;
      const names = new Set([...(wishes.status === "fulfilled" ? wishes.value : []), ...(manual.status === "fulfilled" ? manual.value : [])]);
      setLoaded({ id: accountId, names, failed: wishes.status === "rejected" });
    });
    return () => { active = false; };
  }, [accountId, kind]);

  useEffect(() => {
    if (user) void fetchIsAdmin(user.id).then(setIsAdmin);
  }, [user]);

  const history = loaded.id === accountId ? loaded.names : new Set<string>();
  const ticks = new Set(storageKey ? readTicks(storageKey) : []);
  const notes = storageKey ? readNotes(`${storageKey}:notes`) : {};
  let counts: Record<string, string> = {};
  if (storageKey) counts = readNotes(`${storageKey}:counts`);
  // รายการที่ติ๊กไว้แต่ไม่มีจำนวน นับเป็น 1
  const countOf = (name: string) => ticks.has(name) ? Number(counts[name]) || 1 : 0;
  const saveCount = (name: string, count: number) => {
    const next = { ...counts };
    if (count > 0) next[name] = String(count); else delete next[name];
    try { localStorage.setItem(`${storageKey}:counts`, JSON.stringify(next)); } catch { /* save() จะแจ้งข้อผิดพลาด */ }
  };
  const isOwned = (name: string) => history.has(norm(name)) || ticks.has(name);
  const save = (nextTicks: string[], nextNotes: Record<string, string>) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextTicks));
      localStorage.setItem(`${storageKey}:notes`, JSON.stringify(nextNotes));
      setSavedAt((n) => n + 1);
      setError("");
    } catch { setError(t("Could not save in this browser.", "บันทึกลงเบราว์เซอร์ไม่สำเร็จ")); }
  };
  const toggle = (name: string) => {
    if (!ticks.has(name)) return save([...ticks, name], notes);
    if (notes[name] && !window.confirm(t("Remove this item and its source?", "เอารายการนี้และที่มาออกใช่ไหม"))) return;
    const rest = { ...notes };
    delete rest[name];
    saveCount(name, 0);
    save([...ticks].filter((item) => item !== name), rest);
  };
  const addWithReason = (name: string, reason: string, count: number) => {
    saveCount(name, count);
    if (count > 0) return save([...new Set([...ticks, name])], { ...notes, [name]: reason });
    const rest = { ...notes };
    delete rest[name];
    save([...ticks].filter((item) => item !== name), rest);
  };
  const reasonText = (reason: string) => Object.hasOwn(REASONS, reason) ? t(...REASONS[reason]) : reason;

  const owned = items.filter(isOwned).length;
  const shown = items.filter((name) =>
    (isWeapon ? matchesWeapon(name, weaponFilter) : matchesFilters(name, selected)) &&
    (DISPLAY[name] ?? name).toLowerCase().includes(search.trim().toLowerCase()) &&
    (filter === "all" || (filter === "owned") === isOwned(name)));
  const filters = [
    ["all", t("All", "ทั้งหมด"), items.length],
    ["owned", t("Owned", "มีแล้ว"), owned],
    ["missing", t("Missing", "ยังไม่มี"), items.length - owned],
  ] as const;

  return (
    <div className="space-y-4 p-4 text-white sm:p-6">
      <div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="font-bold">{isWeapon ? t("My weapons", "อาวุธของฉัน") : t("My characters", "ตัวละครของฉัน")}</h1>
            <p className="text-sm text-gray-400">{t(`You own ${owned} of ${items.length}. Click an item to mark it. Wish history is marked automatically.`, `มีแล้ว ${owned} จาก ${items.length} รายการ กดที่การ์ดเพื่อเลือก รายการที่อยู่ในประวัติสุ่มจะเลือกให้อัตโนมัติ`)}</p>
          </div>
          <div className="flex flex-wrap items-start gap-2 lg:justify-end">
            {isAdmin && <ItemAdmin key={`admin-${kind}`} kind={kind} onSaved={() => setSavedAt((n) => n + 1)} />}
            <AddOwned key={kind} isWeapon={isWeapon} disabled={!accountId} onAdd={addWithReason}
              options={items.map((name) => ({ value: name, label: DISPLAY[name] ?? name, count: countOf(name), reason: notes[name] ?? "" }))} />
          </div>
        </div>
        <progress value={owned} max={items.length} className="mt-2 h-2 w-full accent-amber-300" />
      </div>
      {loaded.failed && <p role="alert" className="text-sm text-red-300">{t("Could not load wish history.", "โหลดประวัติการสุ่มไม่สำเร็จ")}</p>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {accounts.length > 1 && (
          <select aria-label={t("Game account", "บัญชีเกม")} value={accountId} className="px-3 py-2 text-sm"
            onChange={(e) => { localStorage.setItem(accountKey, e.target.value); setAccountId(e.target.value); }}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.nickname || "Genshin Account"} - {a.uid}</option>)}
          </select>
        )}
        {filters.map(([id, label, count]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
            className={`rounded-full border border-indigo-200/20 px-4 py-2 text-sm font-semibold ${filter === id ? "bg-purple-600" : ""}`}>{label} ({count})</button>
        ))}
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search", "ค้นหา")} className="min-w-40 flex-1 px-3 py-2 text-sm" />
      </div>
      {isWeapon
        ? <WeaponFilters selected={weaponFilter} onChange={setWeaponFilter} />
        : <CharacterFilters selected={selected} onChange={setSelected} />}
      {!accountId && <p className="text-sm text-gray-400">{t("Add a game account to start marking.", "เพิ่มบัญชีเกมก่อนจึงจะเลือกได้")}</p>}
      {shown.length === 0 && <p className="text-sm text-gray-400">{t("Nothing here.", "ไม่มีรายการ")}</p>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3">
        {shown.map((name) => {
          const fromHistory = history.has(norm(name));
          const has = isOwned(name);
          const info = isWeapon ? WEAPON_INFO[name] : undefined;
          const word = (value: string) => language === "th" ? WEAPON_THAI[value] ?? value : value;
          return (
            <li key={name}>
              <label className={`relative flex h-full cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-amber-300 flex-col items-center rounded-xl border p-2 text-center ${has ? "border-amber-300/70 bg-amber-300/10" : "border-indigo-200/15"}`}>
                <input type="checkbox" checked={has} disabled={fromHistory || !accountId} onChange={() => toggle(name)} className="sr-only" />
                <img src={getGameItemImageSrc(name, kind)} onError={hideBrokenGameImage} alt="" loading="lazy" className={`object-contain ${isWeapon ? `aspect-square w-full rounded-lg bg-gradient-to-b ${RARITY_BG[info?.rarity ?? 0] ?? "from-slate-800 to-slate-600"}` : "h-20 w-20"} ${has ? "" : "opacity-40 grayscale"}`} />
                <span className="mt-1 text-xs font-semibold">{DISPLAY[name] ?? name}</span>
                {info && <span className="text-[10px] text-amber-300" aria-label={`${info.rarity}★`}>{"★".repeat(info.rarity)}</span>}
                {info && <span className="text-[10px] text-gray-400">{[word(info.type), word(info.stat)].filter(Boolean).join(", ")}</span>}
                {(countOf(name) > 1 || (fromHistory && countOf(name) > 0)) && <span className="absolute right-1 top-1 rounded-md bg-amber-300 px-1.5 text-[11px] font-bold text-slate-900">{fromHistory ? "+" : "×"}{countOf(name)}</span>}
                {!fromHistory && notes[name] && <span className="text-[10px] text-amber-200/80">{reasonText(notes[name])}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
