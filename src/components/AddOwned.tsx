import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import ItemPicker from "./ItemPicker";

// eslint-disable-next-line react-refresh/only-export-components
export const REASONS: Record<string, [string, string]> = {
  starter: ["Starter", "ได้ตอนเริ่มเกม"],
  quest: ["Story or quest", "เนื้อเรื่อง / เควสต์"],
  event: ["Event reward", "ของแจกจากกิจกรรม"],
  shop: ["Shop exchange", "แลกจากร้านค้า"],
  forge: ["Forged", "ตีขึ้นเอง"],
  other: ["Other", "อื่น ๆ"],
};

type Props = {
  isWeapon: boolean;
  disabled: boolean;
  options: { value: string; label: string; count: number; reason: string }[];
  onAdd: (name: string, reason: string, count: number) => void;
};

export default function AddOwned({ isWeapon, disabled, options, onAdd }: Props) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [count, setCount] = useState(1);
  const custom = detail.trim();
  const existing = options.find((o) => o.value === name)?.count ?? 0;
  const max = isWeapon ? 99 : 7; // ตัวละครมีได้ C0–C6
  const min = existing ? 0 : 1; // 0 = เอารายการที่เคยเพิ่มออก
  const ready = name && (count === 0 || (reason && (reason !== "other" || custom)));
  const title = isWeapon ? t("Add a weapon not from wishes", "เพิ่มอาวุธที่ไม่ได้มาจากการสุ่ม") : t("Add a character not from wishes", "เพิ่มตัวละครที่ไม่ได้มาจากการสุ่ม");

  const reset = () => { setName(""); setReason(""); setDetail(""); setCount(1); };
  const pick = (value: string) => {
    const item = options.find((o) => o.value === value);
    const saved = item?.reason ?? "";
    const known = !saved || Object.hasOwn(REASONS, saved);
    setName(value);
    setReason(known ? saved : "other");
    setDetail(known ? "" : saved);
    setCount(item?.count || 1);
  };
  const add = () => {
    onAdd(name, reason === "other" ? custom : reason, count);
    dialog.current?.close();
  };
  const step = "gw-action w-11 justify-center text-lg";

  return (
    <div>
      <button type="button" className="gw-action gw-action-main" disabled={disabled} aria-haspopup="dialog" onClick={() => { reset(); dialog.current?.showModal(); }}>
        <Plus size={17} aria-hidden="true" />
        {title}
      </button>
      <dialog ref={dialog} aria-label={title} onKeyDown={(e) => { if (e.key === "Escape") e.preventDefault(); }} onCancel={(e) => e.preventDefault()}
        className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-indigo-200/20 bg-[#10152f] p-0 text-white backdrop:bg-black/70">
        <div className="space-y-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-bold">{title}</h2>
            <button type="button" aria-label={t("Close", "ปิด")} onClick={() => dialog.current?.close()} className="text-xl leading-none text-gray-400">×</button>
          </div>
          <ItemPicker kind={isWeapon ? "weapon" : "character"} options={options} value={name} onPick={pick}
            placeholder={isWeapon ? t("Type or choose a weapon", "พิมพ์หรือเลือกอาวุธ") : t("Type or choose a character", "พิมพ์หรือเลือกตัวละคร")} />
          <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label={t("How you got it", "ได้มาจากไหน")} className="w-full px-3 py-2 text-sm">
            <option value="">{t("How did you get it?", "ได้มาจากไหน")}</option>
            {Object.entries(REASONS).filter(([key]) => isWeapon || key !== "forge").map(([key, [en, th]]) => <option key={key} value={key}>{t(en, th)}</option>)}
          </select>
          {reason === "other" && <input value={detail} maxLength={60} onChange={(e) => setDetail(e.target.value)} placeholder={t("Describe the source", "ระบุที่มา")} className="w-full px-3 py-2 text-sm" />}
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">{t("How many", "ได้มากี่ตัว")}</span>
            <div className="flex items-center gap-2">
              <button type="button" className={step} aria-label={t("Decrease", "ลด")} disabled={count <= min} onClick={() => setCount(count - 1)}>−</button>
              <output className="w-10 text-center font-bold">{count}</output>
              <button type="button" className={step} aria-label={t("Increase", "เพิ่มจำนวน")} disabled={count >= max} onClick={() => setCount(count + 1)}>+</button>
            </div>
          </div>
          <button type="button" className="gw-action gw-action-main w-full justify-center" disabled={!ready} onClick={add}>
            {count === 0 ? t("Remove", "เอาออก") : existing ? t("Save", "บันทึก") : t("Add", "เพิ่ม")}
          </button>
        </div>
      </dialog>
    </div>
  );
}
