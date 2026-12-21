import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { slug, type HistoryBanner } from "../data/bannerHistory";
import { checkArt, uploadArt, type CatalogRow } from "../lib/bannerCatalog";

const field = "w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-white outline-none focus:border-purple-500";
const label = "mb-1.5 block text-xs text-gray-400";
const primary = "rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-purple-500 disabled:opacity-50";

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useLanguage();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-indigo-200/20 bg-[#10152f] shadow-2xl">
      <div className="flex items-center justify-between border-b border-indigo-200/10 px-5 py-4">
        <h2 className="text-xl font-bold text-white">{title}</h2>
        <button type="button" onClick={onClose} aria-label={t("Close", "ปิด")} className="rounded-lg p-2 text-gray-400 hover:bg-white/10 hover:text-white"><X size={18}/></button>
      </div>
      <div className="overflow-y-auto p-5">{children}</div>
    </div>
  </div>;
}

function FileField({ file, onChange }: { file: File | null; onChange: (f: File | null) => void }) {
  return <div>
    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      className="block w-full text-xs text-gray-300 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-purple-600 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-purple-500" />
    {file && <p className="mt-1 truncate text-[11px] text-gray-500">{file.name}</p>}
  </div>;
}

type Props = { onClose: () => void; onSaved: () => void | Promise<void> };

// Add a whole phase at once: up to two character banners, the weapon banner, or a Chronicled Wish.
export function PhaseCreator({ onClose, onSaved }: Props) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<"normal" | "chronicled">("normal");
  const [version, setVersion] = useState("");
  const [phase, setPhase] = useState(1);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [chars, setChars] = useState<{ name: string; debut: boolean; file: File | null }[]>([
    { name: "", debut: false, file: null }, { name: "", debut: false, file: null },
  ]);
  const [weapons, setWeapons] = useState(["", ""]);
  const [weaponFile, setWeaponFile] = useState<File | null>(null);
  const [region, setRegion] = useState("");
  const [roster, setRoster] = useState("");
  const [chronFile, setChronFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const setChar = (i: number, patch: Partial<(typeof chars)[number]>) => setChars((list) => list.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const v = version.trim();
    if (!/^\d+\.\d+$/.test(v)) return setError(t("Version must look like 7.4.", "เวอร์ชันต้องอยู่ในรูปแบบ 7.4"));
    if (!start) return setError(t("Pick a start date.", "เลือกวันเริ่มตู้"));
    const common = { version: v, phase, start_date: start, end_date: end || null };
    const items: { row: CatalogRow; file: File | null }[] = [];

    if (mode === "normal") {
      for (const c of chars) {
        const name = c.name.trim();
        if (!name) continue;
        if (!slug(name)) return setError(t("Use the English character name.", "ใช้ชื่อตัวละครภาษาอังกฤษ"));
        items.push({ row: { ...common, key: `${v}-p${phase}-c-${slug(name)}`, kind: "character_event", title: name, featured: [name], debut: c.debut, image_url: null }, file: c.file });
      }
      const ws = weapons.map((w) => w.trim()).filter(Boolean);
      if (ws.length) items.push({ row: { ...common, key: `${v}-p${phase}-w`, kind: "weapon_event", title: "Epitome Invocation", featured: ws, debut: false, image_url: null }, file: weaponFile });
    } else {
      const r = region.trim();
      if (!r) return setError(t("Enter the region, e.g. Natlan.", "กรอกชื่อภูมิภาค เช่น Natlan"));
      items.push({ row: { ...common, key: `${v}-p${phase}-chronicled`, kind: "chronicled_wish", title: `Chronicled Wish · ${r}`, featured: roster.split(",").map((s) => s.trim()).filter(Boolean), debut: false, image_url: null }, file: chronFile });
    }
    if (!items.length) return setError(t("Add at least one banner.", "กรอกตู้อย่างน้อยหนึ่งตู้"));
    for (const { file } of items) {
      const problem = file ? checkArt(file) : null;
      if (problem) return setError(problem === "type" ? t("Images must be PNG, JPG or WebP.", "รูปต้องเป็น PNG, JPG หรือ WebP") : t("Each image must be 5 MB or smaller.", "รูปแต่ละไฟล์ต้องไม่เกิน 5 MB"));
    }

    setSaving(true); setError("");
    try {
      for (const item of items) if (item.file) item.row.image_url = await uploadArt(item.file, v);
      const { error: saveError } = await supabase.from("banner_catalog").upsert(items.map((i) => i.row), { onConflict: "key" });
      if (saveError) throw new Error(saveError.message);
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  };

  const tab = (id: "normal" | "chronicled", text: string) => <button type="button" onClick={() => setMode(id)} aria-pressed={mode === id} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${mode === id ? "border-purple-400 bg-purple-500/20 text-white" : "border-gray-700 text-gray-400 hover:text-gray-200"}`}>{text}</button>;

  return <Modal title={t("Add banners", "เพิ่มตู้ใหม่")} onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <div className="flex gap-2">{tab("normal", t("Characters + weapon", "ตัวละคร + อาวุธ"))}{tab("chronicled", t("Chronicled Wish", "รวมคำอธิษฐาน"))}</div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div><label className={label}>{t("Version", "เวอร์ชัน")}</label><input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="7.4" className={field} required/></div>
        <div><label className={label}>{t("Phase", "เฟส")}</label><select value={phase} onChange={(e) => setPhase(Number(e.target.value))} className={field}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option></select></div>
        <div><label className={label}>{t("Start", "วันเริ่ม")}</label><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={field} required/></div>
        <div><label className={label}>{t("End (optional)", "วันจบ (ถ้ามี)")}</label><input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={field}/></div>
      </div>

      {mode === "normal" ? <>
        {chars.map((c, i) => <div key={i} className="space-y-2 rounded-xl border border-gray-800 bg-gray-950/50 p-3">
          <p className="text-sm font-semibold text-white">{t("Character banner", "ตู้ตัวละคร")} {i + 1}</p>
          <input value={c.name} onChange={(e) => setChar(i, { name: e.target.value })} placeholder={t("Character name, e.g. Furina", "ชื่อตัวละคร เช่น Furina")} className={field}/>
          <label className="flex items-center gap-2 text-xs text-gray-300"><input type="checkbox" checked={c.debut} onChange={(e) => setChar(i, { debut: e.target.checked })} className="h-4 w-4 accent-purple-500"/>{t("New character (debut)", "ตัวละครใหม่ (เปิดตัวครั้งแรก)")}</label>
          <FileField file={c.file} onChange={(f) => setChar(i, { file: f })}/>
        </div>)}
        <div className="space-y-2 rounded-xl border border-gray-800 bg-gray-950/50 p-3">
          <p className="text-sm font-semibold text-white">{t("Weapon banner", "ตู้อาวุธ")}</p>
          <div className="grid gap-2 sm:grid-cols-2">{weapons.map((w, i) => <input key={i} value={w} onChange={(e) => setWeapons((list) => list.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`${t("Weapon", "อาวุธ")} ${i + 1}`} className={field}/>)}</div>
          <FileField file={weaponFile} onChange={setWeaponFile}/>
        </div>
      </> : <div className="space-y-2 rounded-xl border border-gray-800 bg-gray-950/50 p-3">
        <input value={region} onChange={(e) => setRegion(e.target.value)} placeholder={t("Region, e.g. Natlan", "ภูมิภาค เช่น Natlan")} className={field}/>
        <input value={roster} onChange={(e) => setRoster(e.target.value)} placeholder={t("Selectable characters, comma separated (optional)", "ตัวละครที่เลือกได้ คั่นด้วยจุลภาค (ไม่บังคับ)")} className={field}/>
        <FileField file={chronFile} onChange={setChronFile}/>
      </div>}

      {error && <p className="text-sm text-red-400">{error}</p>}
      <button type="submit" disabled={saving} className={`${primary} w-full`}>{saving ? t("Saving...", "กำลังบันทึก...") : t("Save", "บันทึก")}</button>
    </form>
  </Modal>;
}

// Fix one banner (or swap its image). Saving a built-in banner stores a correction; "Restore" removes it again.
export function BannerEditor({ banner, onClose, onSaved }: Props & { banner: HistoryBanner }) {
  const { t } = useLanguage();
  const isCharacter = banner.kind === "character_event";
  const [title, setTitle] = useState(banner.title);
  const [featuredText, setFeaturedText] = useState(banner.featured.join(", "));
  const [debut, setDebut] = useState(banner.debut);
  const [start, setStart] = useState(banner.start ?? "");
  const [end, setEnd] = useState(banner.end ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  const finish = async () => { await onSaved(); onClose(); };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const name = title.trim();
    if (!name) return setError(t("Enter a name.", "กรอกชื่อ"));
    if (!start) return setError(t("Pick a start date.", "เลือกวันเริ่มตู้"));
    const problem = file ? checkArt(file) : null;
    if (problem) return setError(problem === "type" ? t("Images must be PNG, JPG or WebP.", "รูปต้องเป็น PNG, JPG หรือ WebP") : t("Each image must be 5 MB or smaller.", "รูปแต่ละไฟล์ต้องไม่เกิน 5 MB"));
    setSaving(true); setError("");
    try {
      const row: CatalogRow = {
        key: banner.key, version: banner.version, phase: banner.phase, kind: banner.kind, title: name,
        featured: isCharacter ? [name] : featuredText.split(",").map((s) => s.trim()).filter(Boolean),
        debut: isCharacter ? debut : false, start_date: start, end_date: end || null, image_url: banner.imageUrl ?? null,
      };
      if (file) row.image_url = await uploadArt(file, banner.version);
      const { error: saveError } = await supabase.from("banner_catalog").upsert(row, { onConflict: "key" });
      if (saveError) throw new Error(saveError.message);
      await finish();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true); setError("");
    const { error: deleteError } = await supabase.from("banner_catalog").delete().eq("key", banner.key);
    if (deleteError) { setError(deleteError.message); setSaving(false); return; }
    await finish();
  };

  const isOverride = banner.source === "override";
  return <Modal title={t("Edit banner", "แก้ไขตู้")} onClose={onClose}>
    <form onSubmit={save} className="space-y-4">
      <p className="text-xs text-gray-500">{banner.version} · {t("Phase", "เฟส")} {banner.phase}</p>
      <div><label className={label}>{isCharacter ? t("Character", "ตัวละคร") : t("Title", "ชื่อตู้")}</label><input value={title} onChange={(e) => setTitle(e.target.value)} className={field} required/></div>
      {!isCharacter && <div><label className={label}>{t("Featured items, comma separated", "ไอเทมที่ขึ้นตู้ คั่นด้วยจุลภาค")}</label><input value={featuredText} onChange={(e) => setFeaturedText(e.target.value)} className={field}/></div>}
      {isCharacter && <label className="flex items-center gap-2 text-sm text-gray-300"><input type="checkbox" checked={debut} onChange={(e) => setDebut(e.target.checked)} className="h-4 w-4 accent-purple-500"/>{t("New character (debut)", "ตัวละครใหม่ (เปิดตัวครั้งแรก)")}</label>}
      <div className="grid grid-cols-2 gap-3">
        <div><label className={label}>{t("Start", "วันเริ่ม")}</label><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={field} required/></div>
        <div><label className={label}>{t("End (optional)", "วันจบ (ถ้ามี)")}</label><input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={field}/></div>
      </div>
      <div><label className={label}>{t("Replace image (optional)", "เปลี่ยนรูป (ไม่บังคับ)")}</label><FileField file={file} onChange={setFile}/></div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="submit" disabled={saving} className={primary}>{saving ? t("Saving...", "กำลังบันทึก...") : t("Save", "บันทึก")}</button>
        {banner.source !== "builtin" && (confirming
          ? <span className="flex items-center gap-2 text-xs text-gray-300">{isOverride ? t("Go back to the built-in data?", "คืนเป็นข้อมูลเดิม?") : t("Delete this banner? Records saved on it will no longer show.", "ลบตู้นี้? บันทึกที่ผู้ใช้เก็บไว้ในตู้นี้จะไม่แสดงอีก")}
            <button type="button" onClick={() => void remove()} disabled={saving} className="rounded-lg bg-red-500/20 px-3 py-1.5 font-medium text-red-200 hover:bg-red-500/30">{t("Yes", "ยืนยัน")}</button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-lg px-3 py-1.5 text-gray-400 hover:text-white">{t("Cancel", "ยกเลิก")}</button></span>
          : <button type="button" onClick={() => setConfirming(true)} className="text-sm text-red-300 hover:text-red-200">{isOverride ? t("Restore built-in data", "คืนข้อมูลเดิม") : t("Delete banner", "ลบตู้นี้")}</button>)}
      </div>
    </form>
  </Modal>;
}
