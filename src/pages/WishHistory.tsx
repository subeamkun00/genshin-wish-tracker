
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FileJson, FileSpreadsheet, Upload } from "lucide-react";
import ImportWishesPanel from "../components/ImportWishesPanel";
import { supabase } from "../lib/supabase";
import {
  exportWishesCSV,
  exportWishesJSON,
} from "../lib/exportWishes";
import { useAuth } from "../contexts/AuthContext";
import { getGameItemImageSrc, getGameItemFallbackSrc } from "../lib/gameImages";

import { useLanguage } from "../contexts/LanguageContext";
interface Wish {
  id: string;
  game_account_id: string;
  wish_id: string | null;
  banner_type: string;
  item_name: string;
  item_type: string;
  rarity: number;
  obtained_at: string;
  pity_count: number | null;
  source: string;
}

interface GameAccount {
  id: string;
  uid: string;
  nickname: string;
  server: string;
}

const bannerNames: Record<string, string> = {
  character_event: "Character Event",
  weapon_event: "Weapon Event",
  standard: "Standard",
  chronicled_wish: "Chronicled Wish",
};

/**
 * คำนวณเลขครั้งที่สุ่ม และ pity แยก 4★ / 5★ ของแต่ละประเภทตู้
 * 4★ pity เดินต่อแม้จะได้ 5★ และรีเซ็ตเมื่อได้ 4★ เท่านั้น
 * 5★ pity รีเซ็ตเมื่อได้ 5★ เท่านั้น
 * รายการแรกของแต่ละระดับดาวจะเป็น "—" หากไม่มีจุดเริ่มต้นให้ยืนยันจากข้อมูล
 */
interface WishPityDetails {
  pullNumber: Map<string, number>;
  fourStar: Map<string, number>;
  fiveStar: Map<string, number>;
  // รายการที่คำนวณโรลเองไม่ได้ (แก้ไขได้) -> ค่าต่ำสุดที่เป็นไปได้จากประวัติที่มี
  editable: Map<string, number>;
}

function compareWishChronology(a: Wish, b: Wish) {
  const timeDifference =
    new Date(a.obtained_at).getTime() - new Date(b.obtained_at).getTime();
  if (timeDifference !== 0) return timeDifference;
  return String(a.wish_id ?? a.id).localeCompare(String(b.wish_id ?? b.id), undefined, { numeric: true });
}

function calculateWishPityDetails(wishes: Wish[]): WishPityDetails {
  const pullNumber = new Map<string, number>();
  const fourStar = new Map<string, number>();
  const fiveStar = new Map<string, number>();
  const byBanner = new Map<string, Wish[]>();
  const editable = new Map<string, number>();

  for (const wish of wishes) {
    const list = byBanner.get(wish.banner_type) ?? [];
    list.push(wish);
    byBanner.set(wish.banner_type, list);
  }

  for (const bannerWishes of byBanner.values()) {
    const chronological = [...bannerWishes].sort(compareWishChronology);
    let fourCounter = 0;
    let fiveCounter = 0;
    let pullCounter = 0;
    let hasFourStartingPoint = false;
    let hasFiveStartingPoint = false;

    for (const wish of chronological) {
      pullCounter += 1;
      fourCounter += 1;
      fiveCounter += 1;
      pullNumber.set(wish.id, pullCounter);

      if (wish.rarity === 4 && !hasFourStartingPoint) editable.set(wish.id, Math.min(fourCounter, 10));
      if (wish.rarity === 5 && !hasFiveStartingPoint) {
        editable.set(wish.id, Math.min(fiveCounter, wish.banner_type === "weapon_event" ? 80 : 90));
      }

      if (wish.rarity === 4) {
        const saved = Number(wish.pity_count);
        if (wish.pity_count !== null && Number.isInteger(saved) && saved >= 1 && saved <= 10) {
          fourStar.set(wish.id, saved);
        } else if (hasFourStartingPoint) {
          fourStar.set(wish.id, fourCounter);
        }
        fourCounter = 0;
        hasFourStartingPoint = true;
      }

      if (wish.rarity === 5) {
        const saved = Number(wish.pity_count);
        const limit = wish.banner_type === "weapon_event" ? 80 : 90;
        if (wish.pity_count !== null && Number.isInteger(saved) && saved >= 1 && saved <= limit) {
          fiveStar.set(wish.id, saved);
        } else if (hasFiveStartingPoint) {
          fiveStar.set(wish.id, fiveCounter);
        }
        fiveCounter = 0;
        hasFiveStartingPoint = true;
      }
    }
  }

  return { pullNumber, fourStar, fiveStar, editable };
}

function getPityLabel(wish: Wish, details: WishPityDetails) {
  if (wish.rarity === 4) {
    const count = details.fourStar.get(wish.id);
    return count ? `${count} / 10` : "—";
  }
  if (wish.rarity === 5) {
    const count = details.fiveStar.get(wish.id);
    const limit = wish.banner_type === "weapon_event" ? 80 : 90;
    return count ? `${count} / ${limit}` : "—";
  }
  return "—";
}

// ช่องแก้ไข "ออกในโรลที่" สำหรับรายการที่ประวัติไม่พอให้คำนวณ
function PityEditor({ wish, label, min, onSaved }: {
  wish: Wish;
  label: string;
  min: number;
  onSaved: (id: string, pity: number) => void;
}) {
  const { t } = useLanguage();
  const max = wish.rarity === 4 ? 10 : wish.banner_type === "weapon_event" ? 80 : 90;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    const pity = Number(value);
    if (!Number.isInteger(pity) || pity < min || pity > max) {
      setError(t(`Enter ${min}-${max}`, `ใส่เลข ${min}-${max}`));
      return;
    }
    setSaving(true);
    setError("");
    const { data, error } = await supabase
      .from("wish_history")
      .update({ pity_count: pity })
      .eq("id", wish.id)
      .select("id");
    setSaving(false);
    // ถ้า RLS ไม่อนุญาต จะไม่มี error แต่ไม่มีแถวถูกแก้
    if (error || !data?.length) {
      setError(error?.message ?? t("Not saved: no permission to update.", "บันทึกไม่ได้: ไม่มีสิทธิ์แก้ไขข้อมูล"));
      return;
    }
    onSaved(wish.id, pity);
    setEditing(false);
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setValue(wish.pity_count === null ? "" : String(wish.pity_count));
          setError("");
          setEditing(true);
        }}
        className="ml-2 rounded-md border border-white/10 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10"
        aria-label={`${t("Edit pity", "แก้ไขโรล")} ${wish.item_name} ${label}`}
      >
        {t("Edit", "แก้ไข")}
      </button>
    );
  }

  return (
    <span className="ml-2 inline-flex flex-wrap items-center gap-1.5">
      <input
        type="number"
        min={min}
        max={max}
        autoFocus
        value={value}
        disabled={saving}
        placeholder={`${min}-${max}`}
        aria-label={t("Pity when obtained", "ออกในโรลที่")}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !saving) void save();
          if (e.key === "Escape") setEditing(false);
        }}
        className="w-20 rounded-md border border-white/20 bg-slate-950 px-2 py-1 text-sm text-slate-100"
      />
      <button type="button" onClick={save} disabled={saving} className="rounded-md bg-amber-400/20 px-2.5 py-1 text-xs text-amber-300 disabled:opacity-50">
        {saving ? "..." : t("Save", "บันทึก")}
      </button>
      <button type="button" onClick={() => setEditing(false)} disabled={saving} className="rounded-md px-2 py-1 text-xs text-slate-400">
        {t("Cancel", "ยกเลิก")}
      </button>
      {error && <span role="alert" className="text-xs text-red-400">{error}</span>}
    </span>
  );
}

export default function WishHistory() {
  const { t } = useLanguage();
  const { user } = useAuth();

  const [accounts, setAccounts] = useState<GameAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  // /history?import=1 (old import links) opens the import panel straight away.
  const [searchParams, setSearchParams] = useSearchParams();
  const [importOpen, setImportOpen] = useState(false);
  const showImport = importOpen || searchParams.get("import") === "1";
  const closeImport = () => {
    setImportOpen(false);
    if (searchParams.has("import")) setSearchParams({}, { replace: true });
  };
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [filter, setFilter] = useState("all");
  // เก็บตัวกรองระดับดาวแยกตามผู้ใช้ และคงค่าไว้หลังรีเฟรชหน้า
  const [selectedRarities, setSelectedRarities] = useState<number[]>(() => {
    if (!user) return [];
    try {
      const saved = localStorage.getItem(`wishHistoryRarities:${user.id}`);
      if (!saved) return [];
      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (value): value is number =>
          typeof value === "number" && [3, 4, 5].includes(value)
      );
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!user) return;
    localStorage.setItem(
      `wishHistoryRarities:${user.id}`,
      JSON.stringify(selectedRarities)
    );
  }, [user, selectedRarities]);

  const toggleRarity = (rarity: number) => {
    setSelectedRarities((current) =>
      current.includes(rarity)
        ? current.filter((value) => value !== rarity)
        : [...current, rarity].sort((a, b) => a - b)
    );
  };

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // โหลดรายการ Game Accounts
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const loadAccounts = async () => {
      setLoading(true);
      setError("");

      const { data, error } = await supabase
        .from("game_accounts")
        .select("id, uid, nickname, server")
        .order("nickname");

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      const accountList = (data ?? []) as GameAccount[];
      setAccounts(accountList);

      if (accountList.length === 0) {
        setSelectedAccount("");
        setWishes([]);
        setLoading(false);
        return;
      }

      const savedId = localStorage.getItem(
        `selectedGameAccount:${user.id}`
      );

      const savedAccount = accountList.find(
        (account) => account.id === savedId
      );

      const accountId = savedAccount?.id ?? accountList[0].id;

      setSelectedAccount(accountId);

      localStorage.setItem(
        `selectedGameAccount:${user.id}`,
        accountId
      );
    };

    void loadAccounts();
  }, [user]);

  // โหลดประวัติการสุ่มของบัญชีที่เลือก
  const loadWishes = useCallback(async (accountId: string) => {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("wish_history")
      .select("*")
      .eq("game_account_id", accountId)
      .order("obtained_at", { ascending: false });

    if (error) {
      setError(error.message);
      setWishes([]);
    } else {
      setWishes((data ?? []) as Wish[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    if (!selectedAccount) {
      setWishes([]);
      return;
    }

    void loadWishes(selectedAccount);
  }, [selectedAccount, loadWishes]);

  // Export ประวัติของบัญชีที่เลือก โดยเคารพตัวกรองประเภทตู้
  const handleExportCSV = () => {
    const account = accounts.find((item) => item.id === selectedAccount);
    if (!account || filteredWishes.length === 0) return;

    exportWishesCSV(
      filteredWishes.map((wish) => ({
        id: wish.wish_id ?? wish.id,
        item_name: wish.item_name,
        item_type: wish.item_type,
        rarity: wish.rarity,
        banner_type: wish.banner_type,
        obtained_at: wish.obtained_at,
      })),
      account.uid
    );
  };

  const handleExportJSON = () => {
    const account = accounts.find((item) => item.id === selectedAccount);
    if (!account || filteredWishes.length === 0) return;

    exportWishesJSON(
      filteredWishes.map((wish) => ({
        id: wish.wish_id ?? wish.id,
        item_name: wish.item_name,
        item_type: wish.item_type,
        rarity: wish.rarity,
        banner_type: wish.banner_type,
        obtained_at: wish.obtained_at,
      })),
      account.uid
    );
  };

  // เปลี่ยน Game Account
  const handleAccountChange = (accountId: string) => {
    setSelectedAccount(accountId);
    setError("");

    if (user) {
      localStorage.setItem(
        `selectedGameAccount:${user.id}`,
        accountId
      );
    }
  };

  // กรองประเภทตู้ ระดับดาว และคำค้นหา โดยคงลำดับล่าสุดไว้ด้านบน
  const bannerAndRarityWishes = wishes.filter((wish) => {
    const matchesBanner = filter === "all" || wish.banner_type === filter;
    const matchesRarity = selectedRarities.length === 0 || selectedRarities.includes(wish.rarity);
    return matchesBanner && matchesRarity;
  });

  const filteredWishes = bannerAndRarityWishes.filter((wish) =>
    wish.item_name.toLocaleLowerCase().includes(searchTerm.trim().toLocaleLowerCase())
  );

  useEffect(() => {
    setPage(1);
  }, [filter, selectedRarities, searchTerm, pageSize, selectedAccount]);

  const pityDetails = calculateWishPityDetails(wishes);
  const totalPages = Math.max(1, Math.ceil(filteredWishes.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedWishes = filteredWishes.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const firstVisible = filteredWishes.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastVisible = Math.min(currentPage * pageSize, filteredWishes.length);

  const totalWishes = filteredWishes.length;

  const fiveStarCount = filteredWishes.filter(
    (wish) => wish.rarity === 5
  ).length;

  const fourStarCount = filteredWishes.filter(
    (wish) => wish.rarity === 4
  ).length;

  const threeStarCount = filteredWishes.filter(
    (wish) => wish.rarity === 3
  ).length;

  return (
    <div className="gw-dark-page space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t('Wish History', 'ประวัติการสุ่ม')}</h1>
          <p className="text-gray-500 mt-1">
            {t('View and manage your Genshin Impact wish history.', 'ดูและจัดการประวัติการสุ่ม Genshin Impact')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportCSV}
            disabled={!selectedAccount || loading || filteredWishes.length === 0}
            className="gw-action"
          >
            <FileSpreadsheet size={17} aria-hidden="true" />
            {t('Export CSV', 'ส่งออก CSV')}
          </button>
          <button
            onClick={handleExportJSON}
            disabled={!selectedAccount || loading || filteredWishes.length === 0}
            className="gw-action"
          >
            <FileJson size={17} aria-hidden="true" />
            {t('Backup JSON', 'สำรองข้อมูล JSON')}
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            aria-haspopup="dialog"
            className="gw-action gw-action-main"
          >
            <Upload size={17} aria-hidden="true" />
            {t('Import Wishes', 'นำเข้าประวัติการสุ่ม')}
          </button>
        </div>
      </div>

      {/* Game Account Selector */}
      <div className="gw-dark-card rounded-xl p-5 shadow-sm">
        <label className="block font-medium mb-2">
          {t('Select Game Account', 'เลือกบัญชีเกม')}
        </label>

        <select
          value={selectedAccount}
          onChange={(e) => handleAccountChange(e.target.value)}
          className="w-full border rounded-lg p-3"
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.nickname} - {account.uid} ({account.server})
            </option>
          ))}
        </select>

        {accounts.length === 0 && (
          <p className="text-gray-500 mt-3">
            {t('Please add a Game Account first.', 'กรุณาเพิ่มบัญชีเกมก่อน')}
          </p>
        )}
      </div>

      {showImport && (
        <ImportWishesPanel
          accounts={accounts}
          accountId={selectedAccount}
          onAccountChange={handleAccountChange}
          onImported={() => loadWishes(selectedAccount)}
          onClose={closeImport}
        />
      )}

      {/* Messages */}
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-red-600">
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="gw-dark-card rounded-xl p-5 shadow-sm">
          <p className="text-gray-500 text-sm">{t('Total Wishes', 'จำนวนการสุ่มทั้งหมด')}</p>
          <p className="text-3xl font-bold mt-2">{totalWishes}</p>
        </div>

        <div className="gw-dark-card rounded-xl p-5 shadow-sm">
          <p className="text-gray-500 text-sm">{t('5-Star Items', 'ไอเทม 5 ดาว')}</p>
          <p className="text-3xl font-bold text-yellow-500 mt-2">
            {fiveStarCount}
          </p>
        </div>

        <div className="gw-dark-card rounded-xl p-5 shadow-sm">
          <p className="text-gray-500 text-sm">{t('4-Star Items', 'ไอเทม 4 ดาว')}</p>
          <p className="text-3xl font-bold text-purple-500 mt-2">
            {fourStarCount}
          </p>
        </div>

        <div className="gw-dark-card rounded-xl p-5 shadow-sm">
          <p className="text-gray-500 text-sm">{t('3-Star Items', 'ไอเทม 3 ดาว')}</p>
          <p className="text-3xl font-bold text-gray-500 mt-2">
            {threeStarCount}
          </p>
        </div>
      </div>

      {/* Banner Filters */}
      <div className="gw-dark-card rounded-xl p-5 shadow-sm">
        <div className="flex flex-wrap gap-2 mb-3">
          {[
            { value: "all", label: t("All", "ทั้งหมด") },
            { value: "character_event", label: t("Character", "ตัวละคร") },
            { value: "weapon_event", label: t("Weapon", "อาวุธ") },
            { value: "standard", label: t("Standard", "ถาวร") },
            { value: "chronicled_wish", label: t("Chronicled", "รวมคำอธิษฐาน") },
          ].map((item) => (
            <button
              key={item.value}
              onClick={() => setFilter(item.value)}
              className={`px-4 py-2 rounded-lg text-sm ${
                filter === item.value
                  ? "bg-purple-600 text-white"
                  : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium text-slate-300">
            {t("Rarity filter", "กรองตามระดับดาว")}
          </span>
          <button
            type="button"
            onClick={() => setSelectedRarities([])}
            aria-pressed={selectedRarities.length === 0}
            className={`rounded-lg px-4 py-2 text-sm transition ${
              selectedRarities.length === 0
                ? "bg-purple-600 text-white"
                : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            {t("All stars", "ทุกระดับ")}
          </button>
          {[3, 4, 5].map((rarity) => {
            const active = selectedRarities.includes(rarity);
            const starColor =
              rarity === 5 ? "text-amber-300" : rarity === 4 ? "text-purple-300" : "text-slate-300";
            return (
              <button
                key={rarity}
                type="button"
                onClick={() => toggleRarity(rarity)}
                aria-pressed={active}
                className={`rounded-lg border px-4 py-2 text-sm transition ${
                  active
                    ? "border-purple-400 bg-purple-600/90 text-white shadow-lg shadow-purple-900/30"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                <span className={active ? "text-white" : starColor}>
                  {rarity} {t("Star", "ดาว")}
                </span>
              </button>
            );
          })}
          {selectedRarities.length > 0 && (
            <span className="text-xs text-slate-400">
              {t("Multiple selections are allowed. Your selection is saved automatically.", "เลือกได้หลายระดับ ระบบบันทึกตัวกรองให้อัตโนมัติ")}
            </span>
          )}
        </div>

        <p className="mb-4 text-xs text-slate-400">
          {t("4-star pity is counted up to 10 pulls and 5-star pity up to 90 pulls (80 for weapon banners). Counters are tracked separately by banner; a dash means the imported history does not include the previous item needed to establish the count.", "4 ดาวนับสะสมไม่เกิน 10 โรล และ 5 ดาวไม่เกิน 90 โรล (ตู้อาวุธ 80 โรล) โดยแยกตามประเภทตู้ เครื่องหมาย - หมายถึงประวัติที่นำเข้ายังไม่มีรายการก่อนหน้าที่ใช้ยืนยันจำนวนโรลได้")}
        </p>

        {loading ? (
          <p className="text-gray-500 py-8 text-center">
            {t('Loading wish history...', 'กำลังโหลดประวัติการสุ่ม...')}
          </p>
        ) : !selectedAccount ? (
          <p className="text-gray-500 py-8 text-center">
            {t('Please add a Game Account first.', 'กรุณาเพิ่มบัญชีเกมก่อน')}
          </p>
        ) : bannerAndRarityWishes.length === 0 ? (
          <p className="text-gray-500 py-8 text-center">
            {t('No wish history found for these filters.', 'ไม่พบประวัติการสุ่มตามตัวกรองนี้')}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[240px] flex-1 max-w-md">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t("Search obtained items...", "ค้นหาไอเทมที่ได้รับ...")}
                  className="w-full rounded-lg border border-white/10 bg-slate-950/60 py-2.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-400">
                {t("Rows", "แสดงต่อหน้า")}
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-slate-100"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </label>
            </div>

            {filteredWishes.length === 0 ? (
              <p className="py-10 text-center text-slate-400">{t("No matching wishes found.", "ไม่พบประวัติที่ตรงกับคำค้นหา")}</p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full min-w-[650px] border-collapse text-left">
                    <thead className="bg-slate-950/70">
                      <tr className="border-b border-white/10 text-xs font-medium tracking-wide text-slate-400">
                        <th className="px-4 py-3">{t("Pull #", "สุ่มครั้งที่")}</th>
                        <th className="px-4 py-3">{t("Item obtained", "ไอเทมที่ได้รับ")}</th>
                        <th className="px-4 py-3">{t("Rarity", "ระดับดาว")}</th>
                        <th className="px-4 py-3">{t("Pity when obtained", "ออกในโรลที่")}</th>
                        <th className="px-4 py-3">{t("Date & time", "วันและเวลาที่ได้รับ")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedWishes.map((wish) => (
                        <tr key={wish.id} className="border-b border-white/[0.07] last:border-0 hover:bg-white/[0.035]">
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm text-slate-300">
                            {pityDetails.pullNumber.get(wish.id) ?? "—"}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <img
                                src={getGameItemImageSrc(wish.item_name, wish.item_type, "icon")}
                                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = getGameItemFallbackSrc(wish.item_name, wish.item_type); }}
                                alt={wish.item_name}
                                className="h-9 w-9 shrink-0 rounded-full border border-white/10 bg-slate-900 object-contain p-0.5"
                              />
                              <div className="min-w-0">
                                <span className={`block truncate text-sm font-semibold ${wish.rarity === 5 ? "text-amber-300" : wish.rarity === 4 ? "text-violet-300" : "text-slate-200"}`}>
                                  {wish.item_name}
                                </span>
                                <span className="block text-xs text-slate-500">
                                  {wish.item_type === "character" ? t("Character", "ตัวละคร") : t("Weapon", "อาวุธ")}
                                  {" · "}{bannerNames[wish.banner_type] ?? wish.banner_type}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span className={wish.rarity === 5 ? "font-bold tracking-tight text-amber-300" : wish.rarity === 4 ? "font-bold tracking-tight text-violet-300" : "text-slate-500"}>
                              {"★".repeat(wish.rarity)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            {wish.rarity === 3 ? (
                              <span className="text-sm text-slate-500">—</span>
                            ) : (
                              <span className={`inline-flex rounded-md px-2.5 py-1 text-sm font-bold tabular-nums ${wish.rarity === 5 ? "bg-amber-400/10 text-amber-300" : "bg-violet-400/10 text-violet-300"}`}>
                                {getPityLabel(wish, pityDetails)}
                              </span>
                            )}
                            {pityDetails.editable.has(wish.id) && (
                              <PityEditor
                                wish={wish}
                                label={getPityLabel(wish, pityDetails)}
                                min={pityDetails.editable.get(wish.id)!}
                                onSaved={(id, pity) =>
                                  setWishes((list) => list.map((item) => (item.id === id ? { ...item, pity_count: pity } : item)))
                                }
                              />
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-400">
                            {new Date(wish.obtained_at).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
                  <span>{firstVisible}–{lastVisible} {t("of", "จาก")} {filteredWishes.length}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setPage(1)} disabled={currentPage === 1} aria-label={t("First page", "หน้าแรก")} className="rounded-lg border border-white/10 px-3 py-2 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30">«</button>
                    <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1} aria-label={t("Previous page", "หน้าก่อน")} className="rounded-lg border border-white/10 px-3 py-2 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30">‹</button>
                    <span className="min-w-[76px] text-center tabular-nums">{currentPage} / {totalPages}</span>
                    <button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage >= totalPages} aria-label={t("Next page", "หน้าถัดไป")} className="rounded-lg border border-white/10 px-3 py-2 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30">›</button>
                    <button type="button" onClick={() => setPage(totalPages)} disabled={currentPage >= totalPages} aria-label={t("Last page", "หน้าสุดท้าย")} className="rounded-lg border border-white/10 px-3 py-2 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30">»</button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
