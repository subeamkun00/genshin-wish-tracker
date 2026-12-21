import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { checkArt, uploadArt } from "../lib/bannerCatalog";
import { customItems, loadItems, type ItemRow } from "../lib/itemCatalog";
import { CHARACTERS } from "../data/characters";
import { WEAPONS } from "../data/weapons";
import { CHARACTER_INFO } from "../data/characterInfo";
import { WEAPON_INFO } from "../data/weaponInfo";

const field = "gw-field";

// คำไทยชุดเดียวกับตัวกรองในหน้าตัวละคร/อาวุธ (ค่าที่บันทึกยังเป็นภาษาอังกฤษเหมือนเดิม)
const THAI: Record<string, string> = {
  Pyro: "ไฟ", Hydro: "น้ำ", Anemo: "ลม", Electro: "ไฟฟ้า", Dendro: "ไม้", Cryo: "น้ำแข็ง", Geo: "หิน",
  Sword: "ดาบมือเดียว", Claymore: "ดาบใหญ่", Polearm: "หอก", Catalyst: "สื่อเวท", Bow: "ธนู", Other: "อื่น ๆ",
  Mondstadt: "มอนด์สตัดท์", Liyue: "หลีเยว่", Inazuma: "อินาซึมะ", Sumeru: "สุเมรุ", Fontaine: "ฟงแตน", Natlan: "นาทลัน", "Nod-Krai": "นอดไคร", Snezhnaya: "สเนซนายา",
  ATK: "พลังโจมตี", HP: "พลังชีวิต", DEF: "พลังป้องกัน", "Elemental Mastery": "ความชำนาญธาตุ", "Energy Recharge": "การฟื้นฟูพลังงาน",
  "CRIT Rate": "อัตราคริ", "CRIT DMG": "ความแรงคริ", "Healing Bonus": "โบนัสการรักษา", "Physical DMG Bonus": "โบนัสความเสียหายกายภาพ",
  "Pyro DMG Bonus": "โบนัสความเสียหายไฟ", "Hydro DMG Bonus": "โบนัสความเสียหายน้ำ", "Anemo DMG Bonus": "โบนัสความเสียหายลม",
  "Electro DMG Bonus": "โบนัสความเสียหายไฟฟ้า", "Dendro DMG Bonus": "โบนัสความเสียหายไม้", "Cryo DMG Bonus": "โบนัสความเสียหายน้ำแข็ง", "Geo DMG Bonus": "โบนัสความเสียหายหิน",
};

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="gw-field-wrap"><span className="gw-field-label">{label}</span>{children}</label>
);

export default function ItemAdmin({ kind, onSaved }: { kind: "character" | "weapon"; onSaved: () => void }) {
  const { language, t } = useLanguage();
  const tr = (v: string) => (language === "th" ? THAI[v] ?? v : v);
  const isWeapon = kind === "weapon";
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const title = isWeapon ? t("Add a new weapon", "เพิ่มอาวุธใหม่") : t("Add a new character", "เพิ่มตัวละครใหม่");
  const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort();
  const characters = Object.values(CHARACTER_INFO);
  const stats = unique((isWeapon ? Object.values(WEAPON_INFO) : characters).map((i) => i.stat));
  const added = [...customItems.values()].filter((item) => item.kind === kind);

  const select = (name: string, label: string, values: string[], suffix = "") => (
    <Field label={label}>
      <select name={name} required defaultValue="" className={field}>
        <option value="" disabled>{t("Select", "เลือก")}</option>
        {values.map((v) => <option key={v} value={v}>{tr(v)}{suffix}</option>)}
      </select>
    </Field>
  );

  const pickImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return file ? { url: URL.createObjectURL(file), name: file.name } : null;
    });
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const name = text("name");
    const file = data.get("image") as File;
    const taken = (isWeapon ? WEAPONS : CHARACTERS).some((n) => n.toLowerCase() === name.toLowerCase());
    if (!name) return setError(t("Enter a name.", "กรอกชื่อ"));
    if (taken) return setError(t("This name already exists.", "มีชื่อนี้อยู่แล้ว"));
    if (checkArt(file)) return setError(t("Use a PNG, JPG or WebP up to 5 MB.", "รูปต้องเป็น PNG, JPG หรือ WebP ไม่เกิน 5 MB"));
    setSaving(true); setError("");
    try {
      const row: ItemRow = {
        name, kind, rarity: Number(text("rarity")), weapon_type: text("weapon_type"), stat: text("stat"),
        element: isWeapon ? null : text("element"), region: isWeapon ? null : text("region"),
        image_url: await uploadArt(file, "items"),
      };
      const { error: saveError } = await supabase.from("item_catalog").insert(row);
      if (saveError) throw new Error(saveError.message);
      await loadItems();
      onSaved();
      form.reset();
      setPreview(null);
      dialog.current?.close();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (name: string) => {
    if (!window.confirm(t(`Delete ${name}?`, `ลบ ${name} ใช่ไหม`))) return;
    const { error: deleteError } = await supabase.from("item_catalog").delete().eq("kind", kind).eq("name", name);
    if (deleteError) return setError(deleteError.message);
    await loadItems();
    onSaved();
  };

  return (
    <div>
      <button type="button" className="gw-action" aria-haspopup="dialog" onClick={() => { setError(""); dialog.current?.showModal(); }}>{title}</button>
      <dialog ref={dialog} aria-label={title} onCancel={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === "Escape") e.preventDefault(); }} className="gw-dialog">
        <form onSubmit={submit} className="gw-dialog-form">
          <div className="gw-dialog-head">
            <h2>{title}</h2>
            <button type="button" aria-label={t("Close", "ปิด")} onClick={() => dialog.current?.close()} className="gw-dialog-close">×</button>
          </div>
          <Field label={t("Name", "ชื่อ")}>
            <input name="name" required maxLength={60} placeholder={t("English name, as in wish history", "ชื่อภาษาอังกฤษ ให้ตรงกับในประวัติสุ่ม")} className={field} />
          </Field>
          <div className="gw-dialog-grid">
            {select("rarity", t("Rarity", "ระดับดาว"), isWeapon ? ["5", "4", "3"] : ["5", "4"], " ★")}
            {!isWeapon && select("element", t("Element", "ธาตุ"), ["Pyro", "Hydro", "Dendro", "Electro", "Anemo", "Cryo", "Geo"])}
            {select("weapon_type", t("Weapon type", "ประเภทอาวุธ"), ["Sword", "Claymore", "Polearm", "Catalyst", "Bow"])}
            {select("stat", t("Bonus stat", "โบนัสค่าสถานะ"), stats)}
          </div>
          {!isWeapon && <Field label={t("Region", "พื้นที่")}>
            <input name="region" required maxLength={40} list="item-regions" placeholder={t("e.g. Mondstadt", "เช่น Mondstadt (ภาษาอังกฤษ)")} className={field} />
            <datalist id="item-regions">{unique(characters.map((i) => i.region)).map((v) => <option key={v} value={v} label={tr(v)} />)}</datalist>
          </Field>}
          <div className="gw-field-wrap">
            <span className="gw-field-label">{t("Image", "รูป")}</span>
            <label className="gw-drop">
              <input name="image" type="file" required accept="image/png,image/jpeg,image/webp" onChange={pickImage} />
              {preview ? <img src={preview.url} alt="" className="gw-drop-thumb" /> : <span className="gw-drop-icon" aria-hidden="true">＋</span>}
              <span className="gw-drop-text">
                <strong>{preview ? preview.name : t("Choose an image", "เลือกรูปภาพ")}</strong>
                <small>{preview ? t("Click to change", "คลิกเพื่อเปลี่ยนรูป") : t("PNG, JPG or WebP, up to 5 MB", "PNG, JPG หรือ WebP ไม่เกิน 5 MB")}</small>
              </span>
            </label>
          </div>
          {error && <p role="alert" className="gw-dialog-error">{error}</p>}
          <button type="submit" disabled={saving} className="gw-action gw-action-main w-full justify-center">{saving ? t("Saving...", "กำลังบันทึก...") : t("Save", "บันทึก")}</button>
          {added.length > 0 && <ul className="gw-dialog-list">
            {added.map((item) => <li key={item.name}>
              <span>{item.name}</span>
              <button type="button" onClick={() => void remove(item.name)} className="gw-action-danger-link">{t("Delete", "ลบ")}</button>
            </li>)}
          </ul>}
        </form>
      </dialog>
    </div>
  );
}
