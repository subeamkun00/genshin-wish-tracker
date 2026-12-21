import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ChevronDown, Download, LogOut, Settings, Users } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";

export default function Header() {
  const { user, signOut } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const [accounts, setAccounts] = useState<{ id: string; uid: string; nickname: string; server: string }[]>([]);
  const [activeId, setActiveId] = useState("");
  const storageKey = user ? `selectedGameAccount:${user.id}` : "";
  const email = user?.email ?? "Traveler";
  const initial = email.trim().charAt(0).toUpperCase() || "T";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    supabase.from("game_accounts").select("id, uid, nickname, server").order("nickname").then(({ data }) => {
      if (cancelled || !data) return;
      setAccounts(data);
      const saved = localStorage.getItem(storageKey);
      setActiveId(data.some((a) => a.id === saved) ? (saved as string) : data[0]?.id ?? "");
    });
    return () => { cancelled = true; };
  }, [open, user, storageKey]);

  const switchAccount = (id: string) => {
    if (id === activeId) return;
    localStorage.setItem(storageKey, id);
    setActiveId(id);
    window.dispatchEvent(new Event("gw-account-changed"));
  };

  const handleLogout = async () => {
    setLoading(true); setError("");
    try { await signOut(); navigate("/login", { replace: true }); }
    catch (err) { setError(err instanceof Error ? err.message : t("Logout failed", "ออกจากระบบไม่สำเร็จ")); }
    finally { setLoading(false); }
  };

  return <header className="gw-header flex min-h-[58px] flex-wrap items-center justify-end gap-3 px-4 py-2 sm:px-6 lg:px-8">
    <div className="inline-flex rounded-full border border-indigo-200/20 bg-[#111735]/75 p-1 shadow-lg backdrop-blur-md" aria-label="Choose language">
      <button type="button" onClick={() => setLanguage("th")} aria-pressed={language === "th"} className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${language === "th" ? "bg-violet-600 text-white shadow-md" : "text-indigo-100/70 hover:text-white"}`}>🇹🇭 <span className="ml-1">ไทย</span></button>
      <button type="button" onClick={() => setLanguage("en")} aria-pressed={language === "en"} className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${language === "en" ? "bg-violet-600 text-white shadow-md" : "text-indigo-100/70 hover:text-white"}`}>🇬🇧 <span className="ml-1">English</span></button>
    </div>
    <div ref={menuRef} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} className="flex items-center gap-2 rounded-full border border-indigo-200/20 bg-[#111735]/75 py-1 pl-1 pr-3 text-indigo-100 shadow-lg backdrop-blur-md transition hover:border-indigo-200/40">
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-gradient-to-br from-violet-300 to-indigo-600 font-black text-white">{initial}</span>
        <span className="hidden max-w-28 truncate text-xs sm:block">{email}</span>
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`}/>
      </button>
      {open && <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-indigo-200/20 bg-[#10152f] p-2 shadow-2xl">
        <div className="border-b border-indigo-200/10 px-3 pb-2 pt-1">
          <p className="text-[11px] text-indigo-100/50">{t("Signed in as", "เข้าสู่ระบบในชื่อ")}</p>
          <p className="truncate text-sm font-semibold text-indigo-50">{email}</p>
        </div>
        <div className="border-b border-indigo-200/10 py-2">
          <p className="px-3 pb-1 text-[11px] text-indigo-100/50">{t("Game account", "บัญชีเกม")}</p>
          {accounts.length === 0 && <p className="px-3 py-1.5 text-xs text-indigo-100/60">{t("No game account yet", "ยังไม่มีบัญชีเกม")}</p>}
          <div className="max-h-44 overflow-y-auto">
            {accounts.map((a) => <button key={a.id} type="button" role="menuitemradio" aria-checked={a.id === activeId} onClick={() => switchAccount(a.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-white/5 ${a.id === activeId ? "bg-violet-600/20" : ""}`}>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-indigo-50">{a.nickname || "Traveler"}</span><span className="block truncate text-[11px] text-indigo-100/55">UID {a.uid} · {a.server}</span></span>
              {a.id === activeId && <Check size={16} className="shrink-0 text-amber-300"/>}
            </button>)}
          </div>
        </div>
        <nav className="border-b border-indigo-200/10 py-2">
          <Link to="/accounts" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-indigo-100 transition hover:bg-white/5"><Users size={17}/>{t("Manage game accounts", "จัดการบัญชีเกม")}</Link>
          <Link to="/history?import=1" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-indigo-100 transition hover:bg-white/5"><Download size={17}/>{t("Import wishes", "นำเข้าประวัติการสุ่ม")}</Link>
          <Link to="/settings" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-indigo-100 transition hover:bg-white/5"><Settings size={17}/>{t("Settings", "ตั้งค่า")}</Link>
        </nav>
        <button type="button" role="menuitem" onClick={handleLogout} disabled={loading} className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-50">
          <LogOut size={17}/>{loading ? t("Signing out...", "กำลังออกจากระบบ...") : t("Logout", "ออกจากระบบ")}
        </button>
        {error && <p className="px-3 pt-1 text-xs text-rose-300">{error}</p>}
      </div>}
    </div>
  </header>;
}
