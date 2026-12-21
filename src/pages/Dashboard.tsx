import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, BarChart3, Clock3, Gift, Sparkles,
  Star, Users, Zap, ChevronRight, CircleHelp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import PityCard from "../components/PityCard";
import { calculateCharacterGachaStats } from "../lib/gachaStats";
import { calculatePity } from "../lib/pity";
import { getGameItemImageSrc, hideBrokenGameImage } from "../lib/gameImages";

interface GameAccount { id: string; uid: string; nickname: string | null; server: string | null; }
interface Wish {
  id: string; game_account_id: string; banner_type: string; item_name: string;
  item_type: string; rarity: number; obtained_at: string; pity_count: number | null;
  source: string; is_featured: boolean | null;
}

const bannerNames: Record<string, { en: string; th: string }> = {
  character_event: { en: "Character Event", th: "กิจกรรมตัวละคร" },
  weapon_event: { en: "Weapon Event", th: "กิจกรรมอาวุธ" },
  standard: { en: "Standard", th: "ตู้ถาวร" },
  chronicled_wish: { en: "Chronicled Wish", th: "รวมคำอธิษฐาน" },
};
const bannerSettings = [
  { type: "character_event", title: "Character Event", th: "กิจกรรมตัวละคร" },
  { type: "weapon_event", title: "Weapon Event", th: "กิจกรรมอาวุธ" },
  { type: "standard", title: "Standard", th: "ตู้ถาวร" },
  { type: "chronicled_wish", title: "Chronicled Wish", th: "รวมคำอธิษฐาน" },
];
function timeAgo(date: string, language: string) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86400000));
  if (language === "th") return days === 0 ? "วันนี้" : days === 1 ? "1 วันที่แล้ว" : days < 7 ? `${days} วันที่แล้ว` : `${Math.floor(days / 7)} สัปดาห์ที่แล้ว`;
  return days === 0 ? "Today" : days === 1 ? "1 day ago" : days < 7 ? `${days} days ago` : `${Math.floor(days / 7)} week(s) ago`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [accounts, setAccounts] = useState<GameAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingWishes, setLoadingWishes] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadAccounts = async () => {
      if (!user) { setLoadingAccounts(false); return; }
      setLoadingAccounts(true); setError("");
      const { data, error: queryError } = await supabase.from("game_accounts")
        .select("id, uid, nickname, server").eq("user_id", user.id).order("nickname");
      if (queryError) { setError(queryError.message); setAccounts([]); setSelectedAccount(""); setLoadingAccounts(false); return; }
      const list = (data ?? []) as GameAccount[];
      setAccounts(list);
      const savedId = localStorage.getItem(`selectedGameAccount:${user.id}`);
      const accountId = list.find((a) => a.id === savedId)?.id ?? list[0]?.id ?? "";
      setSelectedAccount(accountId);
      if (accountId) localStorage.setItem(`selectedGameAccount:${user.id}`, accountId);
      setLoadingAccounts(false);
    };
    void loadAccounts();
  }, [user]);

  useEffect(() => {
    const loadWishes = async () => {
      if (!selectedAccount) { setWishes([]); setLoadingWishes(false); return; }
      setLoadingWishes(true); setError("");
      const { data, error: queryError } = await supabase.from("wish_history")
        .select("id, game_account_id, banner_type, item_name, item_type, rarity, obtained_at, pity_count, source, is_featured")
        .eq("game_account_id", selectedAccount).order("obtained_at", { ascending: false });
      if (queryError) { setError(queryError.message); setWishes([]); }
      else setWishes((data ?? []) as Wish[]);
      setLoadingWishes(false);
    };
    void loadWishes();
  }, [selectedAccount]);

  const handleAccountChange = (id: string) => {
    setSelectedAccount(id);
    if (user) localStorage.setItem(`selectedGameAccount:${user.id}`, id);
  };
  const total = wishes.length;
  const five = wishes.filter((w) => w.rarity === 5).length;
  const four = wishes.filter((w) => w.rarity === 4).length;
  const three = wishes.filter((w) => w.rarity === 3).length;
  const primogems = total * 160;
  const recent = wishes.slice(0, 5);
  const recentFiveStars = wishes.filter((w) => w.rarity === 5 && w.banner_type !== "standard").slice(0, 5);
  const characterStats = calculateCharacterGachaStats(wishes);
  const pityResults = calculatePity(wishes);
  const characters = useMemo(() => {
    const seen = new Set<string>();
    return wishes.filter((w) => w.rarity >= 4 && /character/i.test(w.item_type) && !seen.has(w.item_name) && !!seen.add(w.item_name)).slice(0, 6);
  }, [wishes]);
  const rate5 = total ? (five / total) * 100 : 0;
  const rate4 = total ? (four / total) * 100 : 0;
  const rate3 = total ? (three / total) * 100 : 0;
  const displayName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Traveler";
  const chart = `conic-gradient(#f5c451 0 ${rate5}%, #a65be8 ${rate5}% ${rate5 + rate4}%, #7f9cf5 ${rate5 + rate4}% 100%)`;

  return (
    <div className="gw-dashboard space-y-4 sm:space-y-5">
      <section className="gw-hero relative isolate overflow-hidden rounded-b-2xl border border-indigo-300/20">
        <div className="gw-hero-art" />
        <div className="relative z-10 flex min-h-[210px] items-center px-5 pb-7 pt-16 sm:min-h-[220px] sm:px-8 sm:pt-16 lg:px-10">
          <div className="max-w-[58%] sm:max-w-[55%]">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[.24em] text-indigo-200/80">GENSHIN WISH TRACKER</p>
            <h1 className="text-2xl font-black leading-tight text-white drop-shadow-lg sm:text-3xl lg:text-4xl">
              {t(`Welcome back, ${displayName}! 👋`, `สวัสดีครับ, ${displayName}! 👋`)}
            </h1>
            <p className="mt-2 text-sm text-indigo-100/90 sm:text-base">{t("Your journey through Teyvat, in one place.", "มาดูสถิติการสุ่มของคุณกันเถอะ ✨")}</p>
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-[54%] bg-gradient-to-l from-transparent via-indigo-950/5 to-indigo-950/40" />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-[1.15fr_.9fr_1fr]">
        <div className="gw-panel gw-total-card relative min-h-[205px] overflow-hidden p-5 sm:p-6">
          <img src="/images/characters/Raiden%20Shogun.webp" alt="" onError={hideBrokenGameImage} className="pointer-events-none absolute right-0 top-1/2 h-[125%] w-[55%] -translate-y-1/2 object-contain object-right opacity-90 [mask-image:linear-gradient(to_right,transparent,black_28%)]" />
          <div className="relative z-10 flex h-full flex-col justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-indigo-100"><Sparkles size={19} className="text-cyan-200"/>{t("Total Wishes", "ภาพรวมการสุ่มทั้งหมด")}</div>
            <div className="flex items-end gap-3"><span className="text-4xl font-black tracking-tight text-white sm:text-5xl">{total.toLocaleString()}</span><span className="mb-1 text-xs text-indigo-100/80">{t("wishes", "ครั้งที่สุ่มทั้งหมด")}</span></div>
            <p className="text-xs text-emerald-300"><Zap size={13} className="mr-1 inline"/>{t("Your wish journey so far", "บันทึกการเดินทางของคุณ")}</p>
          </div>
        </div>
        <div className="gw-panel gw-nebula-panel min-h-[174px] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-100"><Star size={19} className="text-amber-300"/>{t("5★ Rate", "อัตราการได้ 5 ดาว")}</div>
          <div className="mt-5 flex items-center gap-4"><div className="gw-gem flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-4xl">✦</div><div><p className="text-4xl font-black text-white">{rate5.toFixed(1)}%</p><p className="mt-1 text-xs text-indigo-100/70">{five.toLocaleString()} {t("five-star items", "ไอเทม 5 ดาว")}</p></div></div>
          <p className="mt-3 text-xs text-emerald-300">{t("Calculated from your wish history", "คำนวณจากประวัติการสุ่มของคุณ")}</p>
        </div>
        <div className="gw-panel min-h-[205px] p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-indigo-100"><BarChart3 size={19} className="text-pink-200"/>{t("Latest banner activity", "สถิติแบนเนอร์ล่าสุด")}</div>
          <div className="gw-banner relative flex min-h-[94px] items-end overflow-hidden rounded-xl p-3">
            <div className="relative z-10"><p className="text-[10px] font-bold uppercase tracking-widest text-white/70">{t("Your latest wish", "การสุ่มล่าสุดของคุณ")}</p><p className="mt-1 max-w-[230px] truncate text-sm font-bold text-white">{recent[0]?.item_name ?? t("No wishes yet", "ยังไม่มีประวัติการสุ่ม")}</p></div>
            <Gift className="absolute right-4 top-4 text-white/90" size={25}/>
            <Link to="/banners" className="absolute bottom-3 right-3 rounded-full bg-indigo-700/90 p-2 text-white hover:bg-indigo-500" aria-label={t("View banners", "ดูแบนเนอร์")}><ChevronRight size={17}/></Link>
          </div>
          <p className="mt-2 text-xs text-indigo-100/70"><Clock3 size={13} className="mr-1 inline"/>{recent[0] ? timeAgo(recent[0].obtained_at, language) : t("Import history to get started", "นำเข้าประวัติการสุ่มเพื่อเริ่มต้น")}</p>
        </div>
      </section>

      {error && <div className="rounded-xl border border-rose-400/30 bg-rose-950/40 p-4 text-sm text-rose-200">{error}</div>}

      {loadingWishes ? <div className="gw-panel p-10 text-center text-indigo-200/70">{t("Loading wish statistics...", "กำลังโหลดสถิติการสุ่ม...")}</div> : <>
        <section className="grid grid-cols-1 gap-3 xl:grid-cols-[.95fr_1.75fr]">
          <div className="gw-panel p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold text-white"><Clock3 size={19} className="text-amber-200"/>{t("Recent 5★ Wishes", "5★ ล่าสุดที่ได้")}</h2><Link to="/history" className="text-xs text-violet-300 hover:text-white">{t("View all", "ดูทั้งหมด")} <ArrowRight size={13} className="inline"/></Link></div>
            {recentFiveStars.length === 0 ? <div className="py-8 text-center text-sm text-indigo-200/60">{wishes.length === 0 ? t("No wish history yet. Import your history to begin.", "ยังไม่มีประวัติการสุ่ม ลองนำเข้าประวัติของคุณก่อน") : t("No 5★ from event banners yet. Keep wishing!", "ยังไม่เคยได้ 5★ จากตู้กิจกรรม สู้ต่อไป!")}</div> : <div className="space-y-2">{recentFiveStars.map((wish) => <div key={wish.id} className="gw-recent-row flex items-center gap-3 rounded-xl px-2 py-2"><img src={getGameItemImageSrc(wish.item_name, wish.item_type, "icon")} onError={hideBrokenGameImage} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-lg border border-white/10 bg-indigo-950 object-contain p-0.5"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{wish.item_name}</p><p className="truncate text-[10px] text-indigo-200/55">{bannerNames[wish.banner_type]?.[language] ?? wish.banner_type}{wish.pity_count ? ` · ${t("pity", "พิตตี้")} ${wish.pity_count}` : ""}</p></div><span className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-black ${wish.rarity === 5 ? "bg-amber-400 text-amber-950" : wish.rarity === 4 ? "bg-purple-500 text-white" : "bg-slate-500 text-white"}`}>{wish.rarity}★</span><span className="hidden min-w-[76px] text-right text-[11px] text-indigo-100/65 sm:block">{timeAgo(wish.obtained_at, language)}</span></div>)}</div>}
            <Link to="/history" className="mt-3 flex items-center justify-center gap-2 rounded-full border border-indigo-300/15 py-2 text-xs text-indigo-100/80 hover:bg-white/5">{t("Open wish history", "ดูประวัติทั้งหมด")} <ArrowRight size={14}/></Link>
          </div>
          <div className="gw-panel min-w-0 p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-bold text-white"><Users size={19} className="text-pink-200"/>{t("Your Characters", "ตัวละครที่ได้รับ")}</h2><div className="flex flex-wrap items-center gap-2">{loadingAccounts ? <span className="text-xs text-indigo-200/60">{t("Loading accounts...", "กำลังโหลดบัญชี...")}</span> : accounts.length === 0 ? <Link to="/accounts" className="text-xs text-violet-300 underline">{t("Add account", "เพิ่มบัญชี")}</Link> : <select aria-label={t("Game account", "บัญชีเกม")} value={selectedAccount} onChange={(e) => handleAccountChange(e.target.value)} className="gw-select max-w-[190px] rounded-full px-3 py-1.5 text-[11px]">{accounts.map((a) => <option key={a.id} value={a.id}>{a.nickname || "Genshin Account"} · UID {a.uid}</option>)}</select>}<Link to="/characters" className="rounded-full border border-indigo-300/20 px-3 py-1.5 text-xs text-indigo-100 hover:bg-white/5">{t("View all", "ดูทั้งหมด")} <ArrowRight size={13} className="ml-1 inline"/></Link></div></div>
            {characters.length === 0 ? <div className="flex min-h-[190px] items-center justify-center text-sm text-indigo-200/60">{t("Your 4★ and 5★ characters will appear here.", "ตัวละคร 4★ และ 5★ ที่คุณได้รับจะแสดงที่นี่")}</div> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{characters.map((character) => <div key={character.item_name} className="gw-character-card group overflow-hidden rounded-xl"><div className="relative aspect-[.78] overflow-hidden bg-indigo-950"><img src={getGameItemImageSrc(character.item_name, "character", "portrait")} onError={hideBrokenGameImage} alt={character.item_name} loading="lazy" className="h-full w-full object-contain transition duration-300 group-hover:scale-105"/><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#17152f] via-[#17152f]/65 to-transparent px-1 pb-2 pt-7 text-center"><p className="truncate text-xs font-bold text-white">{character.item_name}</p><p className="text-[10px] text-amber-300">{"★".repeat(character.rarity)}</p></div></div><p className="py-2 text-center text-[11px] font-semibold text-indigo-100">{t("Obtained", "ได้รับแล้ว")}</p></div>)}</div>}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3 lg:grid-cols-[.9fr_1.1fr_1.2fr]">
          <div className="gw-panel p-4 sm:p-5"><h2 className="mb-4 flex items-center gap-2 font-bold text-white"><Sparkles size={18} className="text-cyan-200"/>{t("Wish Statistics", "สถิติการสุ่ม")}</h2><div className="flex items-center gap-4"><div className="gw-donut shrink-0" style={{ background: total ? chart : "#343956" }}><div className="gw-donut-hole"><span className="text-lg font-black text-white">{total.toLocaleString()}</span><span className="text-[9px] text-indigo-200/60">{t("WISHES", "ครั้ง")}</span></div></div><div className="min-w-0 flex-1 space-y-3">{[{label:t("5 Star","5 ดาว"),value:five,rate:rate5,color:"#f5c451"},{label:t("4 Star","4 ดาว"),value:four,rate:rate4,color:"#a65be8"},{label:t("3 Star","3 ดาว"),value:three,rate:rate3,color:"#7f9cf5"}].map((v) => <div key={v.label} className="flex items-center justify-between gap-2 text-xs"><span className="flex items-center gap-2 text-indigo-100/80"><i className="h-2.5 w-2.5 rounded-full" style={{background:v.color}}/>{v.label}</span><b className="text-white">{v.rate.toFixed(2)}%</b></div>)}</div></div></div>
          <div className="gw-panel gw-nebula-panel p-4 sm:p-5"><h2 className="mb-4 flex items-center gap-2 font-bold text-white"><BarChart3 size={18} className="text-violet-200"/>{t("Drop Rates", "อัตราการได้รับ")}</h2><div className="space-y-5 pt-1">{[{label:"5★",rate:rate5,color:"#f5c451"},{label:"4★",rate:rate4,color:"#a65be8"},{label:"3★",rate:rate3,color:"#7f9cf5"}].map((v) => <div key={v.label} className="flex items-center gap-3"><b className="w-8 text-lg" style={{color:v.color}}>{v.label}</b><div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{width:`${Math.min(v.rate,100)}%`,background:v.color}}/></div><span className="w-14 text-right text-xs font-semibold text-indigo-100">{v.rate.toFixed(2)}%</span></div>)}</div><p className="mt-5 text-[10px] leading-relaxed text-indigo-200/50">{t("Rates are calculated from imported records, not official banner odds.", "อัตรานี้คำนวณจากประวัติที่นำเข้า ไม่ใช่อัตราการสุ่มอย่างเป็นทางการ")}</p></div>
          <div className="gw-footer-art relative flex min-h-[190px] items-end rounded-2xl border border-indigo-300/20 p-4"><Link to="/banners" className="rounded-full border border-white/25 bg-[#17183e]/80 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-sm hover:bg-violet-700">{t("Explore banners", "สำรวจแบนเนอร์")} <ArrowRight size={14} className="ml-1 inline"/></Link></div>
        </section>

        <section className="gw-panel p-4 sm:p-5"><div className="mb-4 flex items-center gap-2"><CircleHelp size={18} className="text-amber-200"/><h2 className="font-bold text-white">{t("Character Pity & Guarantee", "Pity และการันตีตัวละคร")}</h2></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-3"><div className="gw-mini-stat"><p>{t("Character Pity", "Pity ตัวละคร")}</p><strong>{characterStats.pity} / 90</strong></div><div className="gw-mini-stat"><p>{t("Remaining Wishes", "จำนวนครั้งที่เหลือ")}</p><strong>{characterStats.remaining}</strong></div><div className="gw-mini-stat"><p>{t("Next 5★ Status", "สถานะ 5★ ครั้งถัดไป")}</p><strong className="!text-xl">{characterStats.nextChance}</strong></div></div><p className="mt-3 text-xs leading-relaxed text-indigo-200/65">{characterStats.guarantee === true ? t("Your latest 5★ was not the featured character. Your next 5★ is guaranteed to be featured.", "5★ ล่าสุดหลุดเรต ดังนั้น 5★ ครั้งถัดไปจะเป็นตัวละครหน้าตู้") : characterStats.guarantee === false ? t("Your latest 5★ was featured. The next 5★ follows the 50/50 system.", "5★ ล่าสุดเป็นตัวละครหน้าตู้ ครั้งถัดไปเป็นระบบ 50/50") : t("Guarantee status is unknown. Check the featured status of your latest 5★ record.", "ยังไม่ทราบสถานะการันตี กรุณาตรวจสอบข้อมูล 5★ ล่าสุด")}</p></section>

        <section><div className="mb-3"><h2 className="font-bold text-white">{t("Pity by Banner", "Pity แยกตามตู้")}</h2><p className="text-xs text-indigo-200/60">{t("Wishes since the latest 5★ in each banner", "จำนวนครั้งที่สุ่มหลังจาก 5★ ล่าสุดในแต่ละตู้")}</p></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">{bannerSettings.map((banner) => { const pity = pityResults.find((r) => r.banner_type === banner.type); if (!pity) return null; return <PityCard key={banner.type} title={language === "th" ? banner.th : banner.title} pity={pity.pity} maxPity={pity.maxPity} softPityStart={pity.softPityStart} hasFiveStar={pity.hasFiveStar} isSoftPity={pity.isSoftPity} status={t("Since last 5★", "นับจาก 5★ ล่าสุด")}/>; })}</div></section>
<p className="flex items-start gap-2 px-1 text-[10px] leading-relaxed text-indigo-200/40"><CircleHelp size={13} className="mt-0.5 shrink-0"/>{t("Statistics are based on records stored in your account. Primogem usage is estimated at 160 per wish. Pity may be inaccurate if the imported history is incomplete.", "สถิติคำนวณจากข้อมูลในบัญชีของคุณ Primogem ประมาณจาก 160 ต่อการสุ่มหนึ่งครั้ง และค่า Pity อาจคลาดเคลื่อนหากประวัติไม่ครบ")}</p>
      </>}
    </div>
  );
}
