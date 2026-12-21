import { useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";

interface ImportResult {
  success?: boolean;
  fetched?: number;
  imported?: number;
  skipped?: number;
  invalid?: number;
  invalidReasons?: Record<string, number>;
  message?: string;
  errors?: string[];
  truncated?: boolean;
}

// ตั้งค่า VITE_API_URL ใน .env เมื่อต้องการเปลี่ยน Backend URL
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/$/, "");

const POWERSHELL_COMMAND = String.raw`Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex "&{$((New-Object System.Net.WebClient).DownloadString('https://gist.github.com/MadeBaruna/1d75c1d37d19eca71591ec8a31178235/raw/getlink.ps1'))} global"`;

type Props = {
  accountId: string;
  accountLabel?: string;
  onImported: () => void | Promise<void>;
  onClose: () => void;
};

// Import a wish history from a Wish History URL into the game account chosen on the Wish History page.
export default function ImportWishesPanel({ accountId, accountLabel, onImported, onClose }: Props) {
  const { t } = useLanguage();

  const [wishUrl, setWishUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState("");

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(
        POWERSHELL_COMMAND,
      );

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    } catch {
      alert(
        "คัดลอกไม่สำเร็จ กรุณาคัดลอกคำสั่งด้วยตนเอง",
      );
    }
  };

  const handleImport = async () => {
    setError("");
    setResult(null);

    if (!accountId) {
      setError("กรุณาเลือกบัญชี Genshin Impact ก่อน");
      return;
    }

    if (!wishUrl.trim()) {
      setError("กรุณาวาง Wish History URL");
      return;
    }

    setLoading(true);

    const controller = new AbortController();
    // การนำเข้าประวัติอาจใช้เวลานาน จึงกำหนด timeout ไว้ 3 นาที
    const timeoutId = window.setTimeout(() => controller.abort(), 180000);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง");
      }

      let response: Response;
      try {
        response = await fetch(`${API_URL}/api/import/wishes`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            url: wishUrl.trim(),
            gameAccountId: accountId,
          }),
          signal: controller.signal,
        });
      } catch (networkError) {
        if (networkError instanceof Error && networkError.name === "AbortError") {
          throw new Error("การนำเข้าใช้เวลานานเกิน 3 นาที กรุณาลองใหม่อีกครั้ง");
        }
        throw new Error(
          `ไม่สามารถเชื่อมต่อ Backend ได้ (${API_URL}) กรุณาตรวจสอบว่าเซิร์ฟเวอร์กำลังทำงานและอินเทอร์เน็ตเชื่อมต่ออยู่`,
        );
      }

      let data: ImportResult = {};
      try {
        data = (await response.json()) as ImportResult;
      } catch {
        throw new Error(
          response.ok
            ? "Backend ส่งข้อมูลกลับมาในรูปแบบที่ไม่ถูกต้อง"
            : `Backend ตอบกลับผิดพลาด (HTTP ${response.status})`,
        );
      }

      if (response.status === 401 || response.status === 403) {
        throw new Error("ไม่มีสิทธิ์ใช้งานหรือเซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่");
      }
      if (response.status === 429) {
        throw new Error("มีคำขอมากเกินไป กรุณารอสักครู่แล้วลองใหม่");
      }
      if (response.status >= 500) {
        throw new Error(data.message || "Backend หรือบริการ HoYoverse ขัดข้อง กรุณาลองใหม่ภายหลัง");
      }
      if (!response.ok || !data.success) {
        // เก็บสถิติจาก Backend ไว้แสดง เพื่อให้เห็นว่าแถวไหนถูกข้าม/ไม่ผ่าน validation
        setResult({
          success: false,
          fetched: data.fetched ?? 0,
          imported: data.imported ?? 0,
          skipped: data.skipped ?? 0,
          invalid: data.invalid ?? 0,
          invalidReasons: data.invalidReasons ?? {},
          message: data.message || `นำเข้าประวัติไม่สำเร็จ (HTTP ${response.status})`,
          errors: data.errors ?? [],
          truncated: data.truncated ?? false,
        });
        const detail = Array.isArray(data.errors) && data.errors.length > 0
          ? `: ${data.errors.slice(0, 2).join("; ")}`
          : "";
        throw new Error((data.message || `นำเข้าประวัติไม่สำเร็จ (HTTP ${response.status})`) + detail);
      }

      setResult({
        success: true,
        fetched: data.fetched ?? 0,
        imported: data.imported ?? 0,
        skipped: data.skipped ?? 0,
        invalid: data.invalid ?? 0,
        invalidReasons: data.invalidReasons ?? {},
        message: data.message || "นำเข้าข้อมูลเรียบร้อยแล้ว",
        errors: data.errors ?? [],
        truncated: data.truncated ?? false,
      });
      setWishUrl("");
      await onImported();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุในการนำเข้าข้อมูล",
      );
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="gw-dark-card rounded-xl border p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">
              {t('Import Wishes', 'นำเข้าประวัติการสุ่ม')}
            </h2>
            {accountLabel && (
              <p className="mt-1 text-xs text-gray-500">
                {t('Importing into', 'นำเข้าเข้าบัญชี')} {accountLabel}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="rounded-lg border border-blue-500 px-4 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50"
            >
              {t('How to get the Wish History URL', 'วิธีรับ Wish History URL')}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('Close', 'ปิด')}
              className="rounded-lg px-3 py-2 text-gray-500 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {!accountId && (
            <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
              {t('Add a game account first (Game Accounts page).', 'ยังไม่มีบัญชีเกม กรุณาเพิ่มบัญชีในหน้า Game Accounts ก่อน')}
            </p>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium">
              {t('Wish History URL', 'ลิงก์ Wish History URL')}
            </label>

            <textarea
              value={wishUrl}
              onChange={(e) => setWishUrl(e.target.value)}
              placeholder="วาง Wish History URL ที่นี่..."
              rows={4}
              className="w-full resize-y rounded-lg border p-3 text-sm outline-none focus:border-blue-500"
            />

            <p className="mt-2 text-xs text-gray-500">
              URL นี้มี authkey ซึ่งเป็นข้อมูลสำคัญ
              ห้ามส่งให้ผู้อื่น
            </p>
          </div>

          <button
            type="button"
            onClick={handleImport}
            disabled={loading || !accountId}
            className="w-full rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "กำลังนำเข้าข้อมูล..." : "Import Wish History"}
          </button>

          {loading && (
            <p className="text-center text-sm text-gray-500">
              กำลังดึงประวัติจาก HoYoverse
              กรุณาอย่าปิดหน้านี้
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-semibold">
            เกิดข้อผิดพลาด
          </p>
          <p className="mt-1">{error}</p>
        </div>
      )}

      {result && result.success === false && (
        <div className="space-y-4 rounded-xl border border-red-400/40 bg-slate-900/80 p-5 text-slate-100">
          <div>
            <h2 className="font-semibold text-red-300">รายละเอียดการนำเข้า</h2>
            <p className="mt-1 text-sm text-slate-300">{result.message}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "ดึงข้อมูลได้", value: result.fetched ?? 0 },
              { label: "บันทึกใหม่", value: result.imported ?? 0 },
              { label: "ข้อมูลซ้ำ/ข้าม", value: result.skipped ?? 0 },
              { label: "ข้อมูลไม่ผ่าน", value: result.invalid ?? 0 },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-slate-800 p-3">
                <p className="text-2xl font-bold">{item.value}</p>
                <p className="text-xs text-slate-300">{item.label}</p>
              </div>
            ))}
          </div>
          {result.invalidReasons && Object.keys(result.invalidReasons).length > 0 && (
            <div className="rounded-lg bg-slate-800 p-4">
              <h3 className="mb-2 font-semibold text-amber-300">สาเหตุที่ข้อมูลไม่ผ่าน</h3>
              <ul className="space-y-1 text-sm">
                {Object.entries(result.invalidReasons).map(([reason, count]) => (
                  <li key={reason} className="flex justify-between gap-4">
                    <code>{reason}</code><span className="font-semibold">{count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result.errors && result.errors.length > 0 && (
            <div className="rounded-lg bg-slate-800 p-4">
              <h3 className="mb-2 font-semibold text-amber-300">รายละเอียดจาก Backend</h3>
              <ul className="list-inside list-disc space-y-1 break-words text-sm">
                {result.errors.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </div>
          )}
          {result.truncated && <p className="text-sm text-amber-300">การดึงข้อมูลหยุดก่อนครบทุกหน้า</p>}
        </div>
      )}

      {result && result.success !== false && (
        <div className="space-y-4 rounded-xl border border-green-200 bg-green-50 p-5">
          <div>
            <h2 className="font-semibold text-green-800">
              นำเข้าข้อมูลเสร็จแล้ว
            </h2>

            <p className="mt-1 text-sm text-green-700">
              {result.message}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg gw-dark-inset p-3">
              <p className="text-2xl font-bold">
                {result.fetched ?? 0}
              </p>
              <p className="text-xs text-gray-500">
                พบข้อมูล
              </p>
            </div>

            <div className="rounded-lg gw-dark-inset p-3">
              <p className="text-2xl font-bold text-green-600">
                {result.imported ?? 0}
              </p>
              <p className="text-xs text-gray-500">
                นำเข้าใหม่
              </p>
            </div>

            <div className="rounded-lg gw-dark-inset p-3">
              <p className="text-2xl font-bold text-orange-500">
                {result.skipped ?? 0}
              </p>
              <p className="text-xs text-gray-500">
                ข้ามข้อมูล
              </p>
            </div>
          </div>

          {result.truncated && (
            <div className="rounded-lg border border-yellow-300 bg-yellow-50 p-3 text-sm text-yellow-800">
              การนำเข้าบางประเภทตู้ถึงขีดจำกัดจำนวนหน้า
              ประวัติอาจยังไม่ครบ
            </div>
          )}

          {result.errors && result.errors.length > 0 && (
            <div className="rounded-lg border border-orange-200/30 gw-dark-inset p-4">
              <h3 className="mb-2 font-semibold text-orange-700">
                รายละเอียดข้อผิดพลาด
              </h3>

              <ul className="list-inside list-disc space-y-1 text-sm text-gray-700">
                {result.errors.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-xs text-gray-500">
            หมายเหตุ: ประวัติที่นำเข้าจะยังไม่ระบุผล
            Won/Lost 50/50 โดยอัตโนมัติ
            คุณสามารถกำหนดผลเองในหน้า Wish History
          </p>
        </div>
      )}

      {showGuide && createPortal((
        <div
          className="gw-guide-modal fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
          onClick={() => setShowGuide(false)}
          role="presentation"
        >
          <section
            aria-modal="true"
            aria-labelledby="wish-guide-title"
            role="dialog"
            className="gw-guide-modal-panel max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-5 shadow-2xl sm:p-7"
            style={{ backgroundColor: "#0d1430", color: "#f8f7ff", opacity: 1, borderColor: "rgba(177,167,255,.35)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 id="wish-guide-title" className="text-xl font-bold text-white">
                  {t('วิธีรับ Wish History URL', 'วิธีรับ Wish History URL')}
                </h2>

                <p className="mt-1 text-sm text-slate-300">
                  สำหรับ Windows — Global Server
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-5 text-sm leading-6 text-slate-200">
              <div>
                <h3 className="mb-1 font-semibold">
                  ขั้นตอนที่ 1: เปิดเกม Genshin Impact
                </h3>
                <p>
                  เปิดเกมบน PC ด้วยบัญชีที่ต้องการนำเข้าประวัติ
                  หากสลับบัญชีเกม ควรปิดแล้วเปิดเกมใหม่ก่อน
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-semibold">
                  ขั้นตอนที่ 2: เปิดหน้า Wish History
                </h3>
                <p>
                  เข้าเมนู Wish → History
                  และรอจนกว่ารายการประวัติการสุ่มจะแสดง
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-semibold">
                  ขั้นตอนที่ 3: เปิด PowerShell
                </h3>
                <p>
                  กดปุ่ม Windows แล้วค้นหา PowerShell
                  จากนั้นเปิด Windows PowerShell
                </p>
              </div>

              <div>
                <h3 className="mb-2 font-semibold">
                  ขั้นตอนที่ 4: คัดลอกคำสั่ง
                </h3>

                <div className="rounded-lg bg-gray-900 p-4 text-white">
                  <code className="block whitespace-pre-wrap break-all text-xs leading-6">
                    {POWERSHELL_COMMAND}
                  </code>
                </div>

                <button
                  type="button"
                  onClick={copyCommand}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700"
                >
                  {copied
                    ? "✓ คัดลอกแล้ว"
                    : "Copy PowerShell Command"}
                </button>
              </div>

              <div>
                <h3 className="mb-1 font-semibold">
                  ขั้นตอนที่ 5: รันคำสั่ง
                </h3>
                <p>
                  กลับไปที่ PowerShell วางคำสั่งที่คัดลอกไว้
                  แล้วกด Enter
                  สคริปต์จะค้นหา Wish History URL
                  จากข้อมูล Cache ของเกม
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-semibold">
                  ขั้นตอนที่ 6: นำ URL มาใส่ในเว็บไซต์
                </h3>
                <p>
                  กลับมาที่หน้าประวัติการสุ่ม กดปุ่มนำเข้าประวัติ
                  วาง URL ลงในช่อง Wish History URL
                  ตรวจว่าเลือกบัญชีเกมถูกต้อง แล้วกด Import Wish History
                </p>
              </div>

              <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
                <h3 className="mb-1 font-semibold">
                  ข้อควรระวัง
                </h3>
                <p className="text-xs leading-5">
                  คำสั่งนี้ดาวน์โหลดและรัน PowerShell Script
                  จาก GitHub Gist โดยตรง
                  ควรตรวจสอบเนื้อหาสคริปต์ก่อนใช้งาน
                  และอย่าแชร์ Wish History URL เพราะมี authkey
                  ซึ่งเป็นข้อมูลสำคัญ
                </p>
              </div>

              <p className="text-xs text-gray-500">
                หมายเหตุ: คำสั่งนี้ใช้สำหรับ Global Server
                หากใช้บัญชี China Server
                ต้องตรวจสอบวิธีรับ URL ให้ตรงกับเซิร์ฟเวอร์
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-lg bg-violet-600 px-5 py-3 font-semibold text-white transition hover:bg-violet-500"
            >
              เข้าใจแล้ว
            </button>
          </section>
        </div>
      ), document.body)}
    </div>
  );
}
