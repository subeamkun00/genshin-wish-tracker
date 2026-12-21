import { NavLink } from "react-router-dom";
import { LayoutDashboard, History, Users, Sword, ChartNoAxesCombined, Settings, Sparkles, Gift, X } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

interface SidebarProps { isOpen: boolean; onClose: () => void; }
const menus = [
  { name: "Dashboard", th: "แดชบอร์ด", path: "/", icon: LayoutDashboard },
  { name: "Wish History", th: "ประวัติการสุ่ม", path: "/history", icon: History },
  { name: "Banners", th: "ตู้กิจกรรม", path: "/banners", icon: Gift },
  { name: "Game Accounts", th: "บัญชีเกม", path: "/accounts", icon: Users },
  { name: "Characters", th: "ตัวละคร", path: "/characters", icon: Sparkles },
  { name: "Weapons", th: "อาวุธ", path: "/weapons", icon: Sword },
  { name: "Statistics", th: "สถิติ", path: "/statistics", icon: ChartNoAxesCombined },
];
export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { language, t } = useLanguage();
  const linkClass = ({ isActive }: { isActive: boolean }) => `gw-nav-link flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${isActive ? "gw-nav-active text-white" : "text-indigo-100/65 hover:bg-white/5 hover:text-white"}`;
  return <aside aria-label={t("Main navigation", "เมนูหลัก")} className={`gw-sidebar fixed inset-y-0 left-0 z-50 flex h-dvh w-[180px] flex-col text-white transition-transform duration-200 ease-out md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"}`}>
    <div className="flex shrink-0 flex-col items-center border-b border-indigo-300/10 px-4 pb-5 pt-5 text-center">
      <img src="/images/logo.jpg" alt="" className="mb-2 h-16 w-16 rounded-2xl object-cover" />
      <h1 className="text-lg font-black leading-tight tracking-tight">Genshin<br/>Wish Tracker</h1>
      <button type="button" aria-label={t("Close navigation menu", "ปิดเมนู")} onClick={onClose} className="absolute right-3 top-3 rounded-lg p-2 text-indigo-100/60 hover:bg-white/10 md:hidden"><X size={19}/></button>
    </div>
    <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-5">{menus.map((menu) => { const Icon = menu.icon; return <NavLink key={menu.path} to={menu.path} end={menu.path === "/"} onClick={onClose} className={linkClass}><Icon size={19}/><span>{language === "th" ? menu.th : menu.name}</span></NavLink>; })}</nav>
    <div className="shrink-0 border-t border-indigo-300/10 px-3 py-3"><NavLink to="/settings" onClick={onClose} className={linkClass}><Settings size={19}/><span>{t("Settings", "ตั้งค่า")}</span></NavLink></div>
    <div className="gw-paimon relative mx-3 mb-3 h-[150px] overflow-hidden rounded-xl"><div className="absolute inset-0 bg-gradient-to-t from-[#0b1029] via-transparent to-transparent"/><div className="absolute bottom-2 left-2 right-2 rounded-full bg-[#f3eaff]/90 px-2 py-1 text-center text-[10px] font-bold text-indigo-950">{t("Good luck with your wishes!", "ขอให้โชคดีในการสุ่มนะ!")}</div></div>
    <div className="shrink-0 border-t border-indigo-300/10 p-3"><div className="rounded-xl border border-indigo-300/15 bg-white/[.04] p-3 text-center"><p className="text-[10px] text-indigo-100/55">Genshin Wish Tracker</p><p className="mt-1 text-xs font-semibold text-indigo-100/80">Version 1.0.0</p><p className="mt-2 text-[10px] text-indigo-200/50">✦ Teyvat awaits you ✦</p></div></div>
  </aside>;
}
