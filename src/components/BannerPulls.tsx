import { useState, type FormEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { getGameItemImageSrc, hideBrokenGameImage } from "../lib/gameImages";

export type PullResult = "won" | "lost" | "guaranteed" | "radiance";

export const RESULTS: { id: PullResult; en: string; th: string; on: string }[] = [
  { id: "won", en: "Won 50/50", th: "ได้เฉยๆ", on: "border-green-400/50 bg-green-500/15 text-green-200" },
  { id: "lost", en: "Lost 50/50", th: "หลุดเรท", on: "border-red-400/50 bg-red-500/15 text-red-200" },
  { id: "guaranteed", en: "Guaranteed", th: "การันตี", on: "border-sky-400/50 bg-sky-500/15 text-sky-200" },
  { id: "radiance", en: "Capturing Radiance", th: "คว้าแสงดาว", on: "border-amber-300/50 bg-amber-400/15 text-amber-200" },
];

// Standard-pool 5★ characters, offered as suggestions when you lose the 50/50 on a character banner.
const STANDARD_CHARACTERS = ["Diluc", "Jean", "Keqing", "Mona", "Qiqi", "Tighnari", "Dehya", "Yumemizuki Mizuki"];

export type PullAccount = { id: string; uid: string; nickname: string | null };
export type BannerPull = {
  id: string;
  banner_key: string;
  item_name: string;
  item_type: "character" | "weapon";
  rarity: number;
  rolls: number;
  game_account_id: string;
  result?: PullResult | null;
  count_extra?: boolean | null;
  created_at?: string;
};

type Props = {
  bannerKey: string;
  bannerType: string;
  featured: string[];
  userId: string;
  accounts: PullAccount[];
  pulls: BannerPull[];
  onChanged: () => void | Promise<void>;
};

// "I got this item in N rolls" on a built-in banner. Stored in banner_pulls, never in wish_history.
// Shown in the Characters / Weapons collection pages.
export default function BannerPulls({ bannerKey, bannerType, featured, userId, accounts, pulls, onChanged }: Props) {
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<"character" | "weapon">(bannerType === "weapon_event" ? "weapon" : "character");
  const [rarity, setRarity] = useState(5);
  const [rolls, setRolls] = useState("");
  const [accountId, setAccountId] = useState("");
  const [result, setResult] = useState<PullResult | "">("");
  const [extra, setExtra] = useState(false);

  const openForm = () => {
    const saved = localStorage.getItem(`selectedGameAccount:${userId}`);
    setAccountId(accounts.some((a) => a.id === saved) ? (saved as string) : accounts[0]?.id ?? "");
    setName(featured.length === 1 ? featured[0] : "");
    setResult("");
    setExtra(false);
    setError(""); setAdding(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const count = Number(rolls);
    if (!name.trim()) return setError(t("Enter an item name.", "กรอกชื่อไอเทม"));
    if (!Number.isInteger(count) || count < 1 || count > 90) return setError(t("Rolls must be a whole number from 1 to 90.", "จำนวนโรลต้องเป็นเลข 1 ถึง 90"));
    if (!accountId) return setError(t("Add a game account first.", "กรุณาเพิ่มบัญชีเกมก่อน"));
    setSaving(true); setError("");
    const { error: insertError } = await supabase.from("banner_pulls").insert({
      user_id: userId, banner_key: bannerKey, banner_type: bannerType, game_account_id: accountId,
      item_name: name.trim(), item_type: type, rarity, rolls: count,
      result: rarity === 5 && result ? result : null,
      // Only sent when ticked, so saving still works before the count_extra column exists.
      ...(extra ? { count_extra: true } : {}),
    });
    setSaving(false);
    if (insertError) return setError(insertError.message);
    setName(""); setRolls(""); setResult(""); setExtra(false); setAdding(false);
    await onChanged();
  };

  const remove = async (id: string) => {
    const { error: deleteError } = await supabase.from("banner_pulls").delete().eq("id", id);
    if (deleteError) return setError(deleteError.message);
    await onChanged();
  };

  const field = "w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white outline-none focus:border-purple-500";
  const accountLabel = (id: string) => { const a = accounts.find((x) => x.id === id); return a ? `${a.nickname || "Traveler"} · ${a.uid}` : ""; };
  const listId = `featured-${bannerKey}`;
  const resultOptions = bannerType === "character_event" ? RESULTS : RESULTS.filter((r) => r.id !== "radiance");
  const suggestions = result === "lost" && type === "character" ? STANDARD_CHARACTERS : featured;

  const pickResult = (id: PullResult) => {
    const next = result === id ? "" : id;
    setResult(next);
    // Lost 50/50 means you did not get the featured item; the others usually mean you did.
    if (next === "lost" && featured.includes(name)) setName("");
    if (next && next !== "lost" && !name && featured.length === 1) setName(featured[0]);
  };

  return <div className="border-t border-gray-800 px-4 pb-4 pt-3">
    <div className="mb-2 flex items-center justify-between gap-2">
      <p className="text-[11px] text-gray-500">{t("Not added to wish history. Shown in Characters and Weapons, and not counted twice if the item was already imported.", "ไม่รวมในประวัติการสุ่ม แสดงในหน้าตัวละครและอาวุธ และถ้าตัวนี้ import มาแล้วจะไม่นับซ้ำ")}</p>
      {!adding && <button type="button" onClick={openForm} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-gray-700 px-2.5 py-1.5 text-xs text-gray-300 hover:bg-gray-800"><Plus size={14}/>{t("Add item", "เพิ่มที่ได้")}</button>}
    </div>

    {pulls.length === 0 && !adding && <p className="text-sm text-gray-500">{t("Nothing recorded yet.", "ยังไม่มีบันทึก")}</p>}

    <ul className="space-y-1.5">
      {pulls.map((p) => <li key={p.id} className="flex items-center gap-3 rounded-lg border border-gray-800 bg-gray-950/60 px-3 py-2">
        <img src={getGameItemImageSrc(p.item_name, p.item_type)} onError={hideBrokenGameImage} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg border border-gray-800 bg-gray-900 object-contain" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-semibold text-white"><span className="truncate">{p.item_name}</span>{p.count_extra && <span className="shrink-0 rounded-md border border-gray-600 px-1.5 py-0.5 text-[10px] font-medium text-gray-300">{t("Extra copy", "ตัวเพิ่ม")}</span>}{p.result && (() => { const r = RESULTS.find((x) => x.id === p.result); return r ? <span className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${r.on}`}>{t(r.en, r.th)}</span> : null; })()}</p>
          <p className="truncate text-[11px] text-gray-500">{p.rarity}★ {p.item_type === "character" ? t("Character", "ตัวละคร") : t("Weapon", "อาวุธ")}{accounts.length > 1 ? ` · ${accountLabel(p.game_account_id)}` : ""}</p>
        </div>
        <span className="shrink-0 rounded-md bg-amber-400/15 px-2 py-1 text-xs font-bold text-amber-200">{p.rolls} {t("rolls", "โรล")}</span>
        <button type="button" onClick={() => void remove(p.id)} title={t("Delete", "ลบ")} className="shrink-0 rounded-lg p-1.5 text-gray-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 size={15}/></button>
      </li>)}
    </ul>

    {adding && <form onSubmit={submit} className="mt-3 space-y-3 rounded-lg border border-gray-800 bg-gray-950/60 p-3">
      <div className="flex items-center justify-between"><p className="text-sm font-semibold text-white">{t("What did you get?", "ได้อะไรมา")}</p><button type="button" onClick={() => setAdding(false)} className="rounded p-1 text-gray-500 hover:text-white" aria-label={t("Close", "ปิด")}><X size={16}/></button></div>
      <input list={listId} value={name} onChange={(e) => setName(e.target.value)} placeholder={result === "lost" ? t("What you got instead", "ตัวที่ได้แทน") : t("Item name", "ชื่อไอเทม")} className={field} required/>
      <datalist id={listId}>{suggestions.map((f) => <option key={f} value={f}/>)}</datalist>
      <div className="grid grid-cols-3 gap-2">
        <select value={type} onChange={(e) => setType(e.target.value as "character" | "weapon")} className={field} aria-label={t("Type", "ประเภท")}><option value="character">{t("Character", "ตัวละคร")}</option><option value="weapon">{t("Weapon", "อาวุธ")}</option></select>
        <select value={rarity} onChange={(e) => setRarity(Number(e.target.value))} className={field} aria-label={t("Rarity", "ระดับดาว")}><option value={5}>5★</option><option value={4}>4★</option></select>
        <input type="number" min={1} max={90} inputMode="numeric" value={rolls} onChange={(e) => setRolls(e.target.value)} placeholder={t("Rolls", "กี่โรล")} className={field} required/>
      </div>
      {rarity === 5 && <div>
        <p className="mb-1.5 text-xs text-gray-400">{t("Result (optional)", "ผลที่ได้ (ไม่บังคับ)")}</p>
        <div className="flex flex-wrap gap-2">
          {resultOptions.map((r) => <button key={r.id} type="button" aria-pressed={result === r.id} onClick={() => pickResult(r.id)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${result === r.id ? r.on : "border-gray-700 text-gray-400 hover:border-gray-500 hover:text-gray-200"}`}>{t(r.en, r.th)}</button>)}
        </div>
      </div>}
      <label className="flex cursor-pointer items-start gap-2 text-xs text-gray-300">
        <input type="checkbox" checked={extra} onChange={(e) => setExtra(e.target.checked)} className="mt-0.5 h-4 w-4 accent-purple-500"/>
        <span>{t("Count as an extra copy", "นับเป็นตัวเพิ่ม")}<span className="block text-[11px] text-gray-500">{t("Tick if you already have this item in your imported history and this is another one.", "ติ๊กถ้าตัวนี้มีใน ประวัติที่ import อยู่แล้ว และอันนี้คืออีกตัวที่ได้เพิ่ม")}</span></span>
      </label>
      {accounts.length > 1 && <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field} aria-label={t("Game account", "บัญชีเกม")}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.nickname || "Traveler"} · {a.uid}</option>)}</select>}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button type="submit" disabled={saving} className="w-full rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-500 disabled:opacity-50">{saving ? t("Saving...", "กำลังบันทึก...") : t("Save", "บันทึก")}</button>
    </form>}
    {!adding && error && <p className="mt-2 text-xs text-red-400">{error}</p>}
  </div>;
}
