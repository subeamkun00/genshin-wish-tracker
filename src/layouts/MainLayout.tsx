import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { loadItems } from "../lib/itemCatalog";
import { useLanguage } from "../contexts/LanguageContext";

export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { t } = useLanguage();
  const [accountKey, setAccountKey] = useState(0);
  const [itemsReady, setItemsReady] = useState(false);
  useEffect(() => { void loadItems().finally(() => setItemsReady(true)); }, []);
  useEffect(() => {
    const bump = () => setAccountKey((k) => k + 1);
    window.addEventListener("gw-account-changed", bump);
    return () => window.removeEventListener("gw-account-changed", bump);
  }, []);
  return <div className="gw-app min-h-screen overflow-x-hidden">
    <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)}/>
    {sidebarOpen && <button type="button" aria-label={t("Close navigation menu", "ปิดเมนู")} onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-black/70 md:hidden"/>}
    <div className="gw-content relative min-h-screen min-w-0 md:ml-[180px]">
      <div className="gw-mobile-bar sticky top-0 z-30 flex h-14 items-center gap-3 px-4 md:hidden"><button type="button" aria-label={sidebarOpen ? t("Close menu", "ปิดเมนู") : t("Open menu", "เปิดเมนู")} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-white/10">{sidebarOpen ? <X size={22}/> : <Menu size={22}/>}</button><span className="font-bold text-white">Genshin Wish Tracker</span></div>
      <Header/>
      <main className="gw-main min-w-0 px-3 pb-8 pt-2 sm:px-5 lg:px-6 lg:pt-3">{itemsReady && <Outlet key={accountKey}/>}</main>
    </div>
  </div>;
}
