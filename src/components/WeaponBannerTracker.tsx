import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { calculatePity } from "../lib/pity";
import { useLanguage } from "../contexts/LanguageContext";

type WeaponWish = {
  banner_type: string;
  rarity: number;
  obtained_at: string;
};

type WeaponBannerTrackerProps = {
  gameAccountId: string;
  wishes: WeaponWish[];
};

type TrackerRow = {
  target_weapon: string | null;
  fate_points: number;
};

export default function WeaponBannerTracker({
  gameAccountId,
  wishes,
}: WeaponBannerTrackerProps) {
  const { t } = useLanguage();
  const [targetWeapon, setTargetWeapon] = useState("");
  const [fatePoints, setFatePoints] = useState("0");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    const loadTracker = async () => {
      setLoading(true);
      setError("");
      setSuccess("");

      const { data, error: loadError } = await supabase
        .from("weapon_banner_tracker")
        .select("target_weapon, fate_points")
        .eq("game_account_id", gameAccountId)
        .maybeSingle();

      if (!active) return;

      if (loadError) {
        setError(
          loadError.message.includes("weapon_banner_tracker")
            ? "ยังไม่มีตาราง weapon_banner_tracker ใน Supabase กรุณารัน SQL Migration ก่อน"
            : loadError.message
        );
      } else if (data) {
        const row = data as TrackerRow;
        setTargetWeapon(row.target_weapon ?? "");
        setFatePoints(String(row.fate_points ?? 0));
      } else {
        setTargetWeapon("");
        setFatePoints("0");
      }

      setLoading(false);
    };

    void loadTracker();
    return () => {
      active = false;
    };
  }, [gameAccountId]);

  const weaponPity = calculatePity(wishes).find(
    (result) => result.banner_type === "weapon_event"
  );
  const pity = weaponPity?.pity ?? 0;
  const maxPity = weaponPity?.maxPity ?? 80;
  const softPityStart = weaponPity?.softPityStart ?? 63;
  const remaining = weaponPity?.remaining ?? 80;
  const hasFiveStar = weaponPity?.hasFiveStar ?? false;
  const isSoftPity = weaponPity?.isSoftPity ?? false;
  const fatePointCount = Number(fatePoints);

  const saveTracker = async () => {
    setSaving(true);
    setError("");
    setSuccess("");

    const { error: saveError } = await supabase
      .from("weapon_banner_tracker")
      .upsert(
        {
          game_account_id: gameAccountId,
          target_weapon: targetWeapon.trim() || null,
          fate_points: fatePointCount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "game_account_id" }
      );

    if (saveError) {
      setError(saveError.message);
    } else {
      setSuccess("บันทึกข้อมูล Weapon Banner แล้ว");
    }

    setSaving(false);
  };

  return (
    <section className="rounded-2xl border border-amber-100 bg-white p-6 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-bold text-gray-900">
          {t('Weapon Banner Tracker', 'ตัวติดตามตู้กิจกรรมอาวุธ')}
        </h2>
        <p className="mt-1 text-sm text-gray-400">
          ติดตาม Weapon Pity, อาวุธเป้าหมาย และ Fate Point
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-amber-50 p-4">
          <p className="text-sm text-gray-500">{t('Weapon Pity', 'Pity อาวุธ')}</p>
          <p className="mt-2 text-3xl font-bold text-amber-600">
            {pity} <span className="text-base font-normal text-gray-400">/ {maxPity}</span>
          </p>
          <p className="mt-1 text-xs text-gray-500">เหลืออีก {remaining} ครั้งถึง Hard Pity</p>
        </div>

        <div className="rounded-xl bg-purple-50 p-4">
          <p className="text-sm text-gray-500">{t('Soft Pity', 'Soft Pity')}</p>
          <p className="mt-2 text-2xl font-bold text-purple-600">
            {isSoftPity ? "เข้าสู่ช่วง Soft Pity" : `${softPityStart}+ โดยประมาณ`}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {hasFiveStar
              ? isSoftPity
                ? "Pity ปัจจุบันอยู่ในช่วง Soft Pity โดยประมาณ"
                : `เริ่มช่วงประมาณ ${softPityStart} ครั้ง`
              : "ไม่พบ 5★ ในประวัติที่บันทึกไว้ อาจมีข้อมูลไม่ครบ"}
          </p>
        </div>

        <div className="rounded-xl bg-blue-50 p-4">
          <p className="text-sm text-gray-500">{t('Fate Point', 'Fate Point')}</p>
          <p className="mt-2 text-3xl font-bold text-blue-600">
            {fatePointCount} <span className="text-base font-normal text-gray-400">/ 1</span>
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {fatePointCount >= 1
              ? "5★ ครั้งถัดไปจะเป็นอาวุธเป้าหมาย ตามกติกา Epitomized Path"
              : "ยังไม่มี Fate Point ที่บันทึกไว้"}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-gray-700">
            {t('Target Weapon', 'อาวุธเป้าหมาย')}
          </span>
          <input
            type="text"
            value={targetWeapon}
            onChange={(event) => setTargetWeapon(event.target.value)}
            placeholder="ชื่ออาวุธ 5★ ที่ต้องการ"
            maxLength={100}
            className="w-full rounded-lg border border-gray-200 p-3 outline-none focus:border-amber-500"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-gray-700">
            {t('Fate Point ที่มี', 'Fate Point ที่มี')}
          </span>
          <select
            value={fatePoints}
            onChange={(event) => setFatePoints(event.target.value)}
            className="w-full rounded-lg border border-gray-200 p-3 outline-none focus:border-amber-500"
          >
            <option value="0">0 — ยังไม่มี Fate Point</option>
            <option value="1">1 — ได้รับ Fate Point แล้ว</option>
          </select>
        </label>
      </div>

      <div className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
        <p className="font-medium text-gray-800">วิธีอัปเดต Fate Point</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>เมื่อได้ 5★ ที่ไม่ใช่อาวุธเป้าหมาย ให้ตั้ง Fate Point เป็น 1</li>
          <li>เมื่อได้อาวุธเป้าหมาย หรือเริ่มรอบตู้ใหม่ ให้ตรวจสอบและปรับเป็น 0 ตามสถานะจริง</li>
          <li>ข้อมูล Fate Point ไม่สามารถคำนวณย้อนหลังจาก Wish History ได้อย่างแม่นยำ หากไม่ทราบอาวุธเป้าหมายเดิม</li>
        </ul>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>
      )}
      {success && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{success}</p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void saveTracker()}
          disabled={loading || saving}
          className="rounded-lg bg-amber-500 px-5 py-3 font-medium text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "กำลังโหลด..." : saving ? "กำลังบันทึก..." : "บันทึก Weapon Tracker"}
        </button>
        <span className="text-xs text-gray-400">
          บันทึกแยกตามบัญชี Genshin ที่เลือก
        </span>
      </div>
    </section>
  );
}
