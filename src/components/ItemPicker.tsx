import { useState, type KeyboardEvent } from "react";
import { getGameItemImageSrc, hideBrokenGameImage } from "../lib/gameImages";
import { useLanguage } from "../contexts/LanguageContext";

type Option = { value: string; label: string; count: number };

type Props = {
  kind: "character" | "weapon";
  options: Option[];
  value: string;
  placeholder: string;
  onPick: (value: string) => void;
};

export default function ItemPicker({ kind, options, value, placeholder, onPick }: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = options.find((o) => o.value === value);
  const shown = options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()));
  const image = (name: string, size: string) => (
    <img key={name} src={getGameItemImageSrc(name, kind)} onError={hideBrokenGameImage} alt="" loading="lazy" className={`${size} shrink-0 object-contain`} />
  );

  const show = () => { if (!open) { setQuery(""); setActive(0); setOpen(true); } };
  const choose = (next: string) => { onPick(next); setOpen(false); };
  const move = (index: number) => {
    setActive(index);
    document.getElementById(`item-option-${index}`)?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") { e.preventDefault(); if (open) move(Math.min(active + 1, shown.length - 1)); else show(); }
    else if (e.key === "ArrowUp" && open) { e.preventDefault(); move(Math.max(active - 1, 0)); }
    else if (e.key === "Enter" && open && shown[active]) { e.preventDefault(); choose(shown[active].value); }
    else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); } // ปิดแค่รายการ ไม่ปิดหน้าต่าง
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        {selected
          ? image(selected.value, "h-14 w-14")
          : <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-dashed border-amber-300/40 bg-amber-300/5 text-2xl font-bold text-amber-300/70">?</span>}
        <input role="combobox" aria-expanded={open} aria-controls="item-options" aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `item-option-${active}` : undefined}
          aria-label={placeholder} placeholder={open && selected ? selected.label : placeholder}
          value={open ? query : selected?.label ?? ""}
          onClick={show} onBlur={() => setOpen(false)} onKeyDown={onKeyDown}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
          className="w-full min-w-0 px-3 py-2 text-sm" />
      </div>
      {open && (
        <ul id="item-options" role="listbox" onMouseDown={(e) => e.preventDefault()}
          className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-indigo-200/20 bg-[#0b1028]">
          {shown.map((o, i) => (
            <li key={o.value} id={`item-option-${i}`} role="option" aria-selected={o.value === value}
              onClick={() => choose(o.value)} onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 px-3 py-1.5 text-sm ${i === active ? "bg-indigo-500/30" : ""}`}>
              {image(o.value, "h-9 w-9")}
              <span>{o.label}{o.count ? ` (×${o.count})` : ""}</span>
            </li>
          ))}
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-gray-400">{t("No matches", "ไม่พบรายการ")}</li>}
        </ul>
      )}
    </div>
  );
}
