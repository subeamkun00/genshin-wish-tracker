import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Download, FileJson, FileSpreadsheet, KeyRound, Users } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { exportWishesCSV, exportWishesJSON, type ExportWish } from "../lib/exportWishes";

type GameAccount = { id: string; uid: string; nickname: string; server: string };

function Section({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
  return <section className="gw-panel grid gap-5 p-5 md:grid-cols-[220px_1fr] md:p-6">
    <div><h2 className="text-xl font-bold text-white">{title}</h2><p className="mt-1 text-sm text-indigo-100/60">{desc}</p></div>
    <div className="min-w-0">{children}</div>
  </section>;
}

export default function Settings() {
  const { user } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [account, setAccount] = useState<GameAccount | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwLoading, setPwLoading] = useState(false);
  const [exporting, setExporting] = useState<"csv" | "json" | null>(null);
  const [exportMsg, setExportMsg] = useState("");

  useEffect(() => {
    if (!user) return;
    supabase.from("game_accounts").select("id, uid, nickname, server").order("nickname").then(({ data }) => {
      if (!data?.length) return;
      const saved = localStorage.getItem(`selectedGameAccount:${user.id}`);
      setAccount(data.find((a) => a.id === saved) ?? data[0]);
    });
  }, [user]);

  const memberSince = user?.created_at ? new Date(user.created_at).toLocaleDateString(language === "th" ? "th-TH" : "en-US", { year: "numeric", month: "long", day: "numeric" }) : "-";

  const changePassword = async (e: FormEvent) => {
    e.preventDefault(); setPwMsg(null);
    if (password.length < 6) return setPwMsg({ ok: false, text: t("Password must be at least 6 characters.", "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร") });
    if (password !== confirm) return setPwMsg({ ok: false, text: t("Passwords do not match.", "รหัสผ่านไม่ตรงกัน") });
    setPwLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setPwLoading(false);
    if (error) return setPwMsg({ ok: false, text: error.message });
    setPassword(""); setConfirm("");
    setPwMsg({ ok: true, text: t("Password updated.", "เปลี่ยนรหัสผ่านแล้ว") });
  };

  const exportData = async (kind: "csv" | "json") => {
    if (!account) return;
    setExporting(kind); setExportMsg("");
    const { data, error } = await supabase.from("wish_history").select("id, item_name, item_type, rarity, banner_type, obtained_at").eq("game_account_id", account.id).order("obtained_at", { ascending: false });
    setExporting(null);
    if (error) return setExportMsg(error.message);
    const wishes = (data ?? []) as ExportWish[];
    if (!wishes.length) return setExportMsg(t("This account has no wishes to export yet.", "บัญชีนี้ยังไม่มีประวัติการสุ่มให้ส่งออก"));
    if (kind === "csv") exportWishesCSV(wishes, account.uid); else exportWishesJSON(wishes, account.uid);
    setExportMsg(t(`Exported ${wishes.length} wishes.`, `ส่งออก ${wishes.length} รายการแล้ว`));
  };

  const btn = "inline-flex items-center gap-2 rounded-xl border border-indigo-200/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-indigo-50 transition hover:bg-white/10 disabled:opacity-50";

  return <div className="mx-auto max-w-4xl space-y-5 pb-6">
    <div><h1>{t("Settings", "ตั้งค่า")}</h1><p className="mt-1 text-indigo-100/60">{t("Manage your account and data.", "จัดการบัญชีและข้อมูลของคุณ")}</p></div>

    <Section title={t("Account", "บัญชี")} desc={t("The email you sign in with.", "อีเมลที่ใช้เข้าสู่ระบบ")}>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div><dt className="text-xs text-indigo-100/55">{t("Email", "อีเมล")}</dt><dd className="mt-1 break-all font-semibold text-indigo-50">{user?.email ?? "-"}</dd></div>
        <div><dt className="text-xs text-indigo-100/55">{t("Member since", "สมัครสมาชิกเมื่อ")}</dt><dd className="mt-1 font-semibold text-indigo-50">{memberSince}</dd></div>
      </dl>
    </Section>

    <Section title={t("Language", "ภาษา")} desc={t("Used across the whole app.", "ใช้กับทั้งแอป")}>
      <div className="inline-flex rounded-full border border-indigo-200/20 bg-[#111735]/75 p-1" role="group">
        {(["th", "en"] as const).map((l) => <button key={l} type="button" aria-pressed={language === l} onClick={() => setLanguage(l)} className={`rounded-full px-5 py-2 text-sm font-bold transition ${language === l ? "bg-violet-600 text-white shadow-md" : "text-indigo-100/70 hover:text-white"}`}>{l === "th" ? "🇹🇭 ไทย" : "🇬🇧 English"}</button>)}
      </div>
    </Section>

    <Section title={t("Game account", "บัญชีเกม")} desc={t("The account shown on every page.", "บัญชีที่แสดงในทุกหน้า")}>
      {account ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200/15 bg-white/[.04] p-4">
        <div><p className="font-semibold text-indigo-50">{account.nickname || "Traveler"}</p><p className="text-sm text-indigo-100/60">UID {account.uid} · {account.server}</p></div>
        <Link to="/accounts" className={btn}><Users size={16}/>{t("Manage accounts", "จัดการบัญชีเกม")}</Link>
      </div> : <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-indigo-100/60">{t("No game account yet.", "ยังไม่มีบัญชีเกม")}</p><Link to="/accounts" className={btn}><Users size={16}/>{t("Add game account", "เพิ่มบัญชีเกม")}</Link></div>}
    </Section>

    <Section title={t("Password", "รหัสผ่าน")} desc={t("Choose a new password for this account.", "ตั้งรหัสผ่านใหม่สำหรับบัญชีนี้")}>
      <form onSubmit={changePassword} className="grid max-w-md gap-4">
        <div><label htmlFor="pw" className="mb-1.5 block text-sm font-semibold text-indigo-100">{t("New password", "รหัสผ่านใหม่")}</label><input id="pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required className="w-full px-3.5 py-2.5"/></div>
        <div><label htmlFor="pw2" className="mb-1.5 block text-sm font-semibold text-indigo-100">{t("Confirm new password", "ยืนยันรหัสผ่านใหม่")}</label><input id="pw2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required className="w-full px-3.5 py-2.5"/></div>
        {pwMsg && <p role="status" className={`text-sm ${pwMsg.ok ? "text-emerald-300" : "text-rose-300"}`}>{pwMsg.text}</p>}
        <div><button type="submit" disabled={pwLoading} className={btn}><KeyRound size={16}/>{pwLoading ? t("Saving...", "กำลังบันทึก...") : t("Update password", "เปลี่ยนรหัสผ่าน")}</button></div>
      </form>
    </Section>

    <Section title={t("Back up your data", "สำรองข้อมูล")} desc={t("Download the wish history of the selected game account.", "ดาวน์โหลดประวัติการสุ่มของบัญชีเกมที่เลือกอยู่")}>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={!account || exporting !== null} onClick={() => exportData("csv")} className={btn}><FileSpreadsheet size={16}/>{exporting === "csv" ? t("Exporting...", "กำลังส่งออก...") : t("Download CSV", "ดาวน์โหลด CSV")}</button>
        <button type="button" disabled={!account || exporting !== null} onClick={() => exportData("json")} className={btn}><FileJson size={16}/>{exporting === "json" ? t("Exporting...", "กำลังส่งออก...") : t("Download JSON", "ดาวน์โหลด JSON")}</button>
        <Link to="/history?import=1" className={btn}><Download size={16}/>{t("Import wishes", "นำเข้าประวัติการสุ่ม")}</Link>
      </div>
      {exportMsg && <p role="status" className="mt-3 text-sm text-indigo-100/70">{exportMsg}</p>}
    </Section>
  </div>;
}
