import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import "./ImportWishesPanel.css";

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
  accounts: { id: string; uid: string; nickname: string }[];
  accountId: string;
  onAccountChange: (accountId: string) => void;
  onImported: () => void | Promise<void>;
  onClose: () => void;
};

type Platform = "pc" | "android" | "ios";

function Step({ mark, ring, children }: { mark: ReactNode; ring?: boolean; children: ReactNode }) {
  return (
    <li className="wi-step">
      <div className="wi-rail">
        <span className={ring ? "wi-num wi-ring" : "wi-num"}>{mark}</span>
        <span className="wi-bar" />
      </div>
      <div className="wi-content">{children}</div>
    </li>
  );
}

// Import a wish history from a Wish History URL into the game account chosen on the Wish History page.
export default function ImportWishesPanel({ accounts, accountId, onAccountChange, onImported, onClose }: Props) {
  const { t } = useLanguage();

  const [wishUrl, setWishUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [showFaq, setShowFaq] = useState(false);
  const [platform, setPlatform] = useState<Platform>("pc");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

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

  const pcSteps = [
    t("Open Genshin Impact on this PC. If you switched accounts, restart the game first.", "เปิดเกม Genshin Impact บน PC เครื่องนี้ (ถ้าสลับบัญชี ให้ปิดแล้วเปิดเกมใหม่ก่อน)"),
    t("Open Wish → History in the game and wait for it to load.", "ในเกมเข้า Wish → History แล้วรอจนประวัติแสดง"),
    t("Press the Windows key and search for PowerShell.", "กดปุ่ม Windows แล้วค้นหา PowerShell"),
  ];
  const iosSteps = [
    t("Install the Stream app from the App Store.", "ติดตั้งแอป Stream จาก App Store"),
    t("Open Stream, tap Sniff Now, then allow the VPN and install its CA certificate.", "เปิด Stream กด Sniff Now แล้วอนุญาต VPN และติดตั้งใบรับรอง CA"),
    t("In iOS Settings, install and trust the Stream certificate.", "ไปที่การตั้งค่า iOS ติดตั้งและเชื่อถือใบรับรองของ Stream"),
    t("Start sniffing, then open Wish → History in the game and wait for it to load.", "เริ่ม Sniff แล้วเปิดเกม เข้า Wish → History รอจนโหลดเสร็จ"),
    t("Stop sniffing. In Sniff History, open the getGachaLog request and copy its link.", "หยุด Sniff เข้า Sniff History เปิดรายการ getGachaLog แล้วคัดลอกลิงก์"),
    t("When finished, turn off the VPN and remove the certificate.", "เสร็จแล้วให้ปิด VPN และลบใบรับรองออกจากเครื่อง"),
  ];
  const lastNumber = platform === "pc" ? 9 : platform === "ios" ? 10 : 5;

  const stats = result
    ? [
        { label: t("Found", "พบข้อมูล"), value: result.fetched ?? 0 },
        { label: t("Newly saved", "บันทึกใหม่"), value: result.imported ?? 0 },
        { label: t("Skipped", "ข้อมูลซ้ำ/ข้าม"), value: result.skipped ?? 0 },
        { label: t("Invalid", "ข้อมูลไม่ผ่าน"), value: result.invalid ?? 0 },
      ]
    : [];

  return createPortal(
    <dialog
      ref={dialogRef}
      className="wi-dialog"
      aria-labelledby="wi-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!loading) onClose();
      }}
    >
      <header className="wi-head">
        <h2 id="wi-title">{t("Import Wish History", "นำเข้าประวัติการสุ่ม")}</h2>
        <button type="button" className="wi-close" onClick={onClose} disabled={loading} aria-label={t("Close", "ปิด")}>
          ✕
        </button>
      </header>

      <div className="wi-body">
        <div className="wi-banner">
          <span className="wi-star" aria-hidden="true">✦</span>
          <div>
            <p><strong>{t("Import and keep your wish history beyond the in-game limit.", "นำเข้าและเก็บประวัติการสุ่มไว้ได้นานกว่าที่ในเกมเก็บให้")}</strong></p>
            <p>{t("Pity and statistics are calculated from the imported data.", "ระบบจะคำนวณ Pity และสถิติจากข้อมูลที่นำเข้า")}</p>
            <p className="wi-warn">{t("The link contains your authkey. Never share it.", "ลิงก์มี authkey ของคุณ ห้ามส่งให้ผู้อื่น")}</p>
          </div>
        </div>

        <ol>
          <Step ring mark={1}>
            <label htmlFor="wi-account">{t("Game account (Global Server)", "บัญชีเกม (Global Server)")}</label>
            {accounts.length === 0 ? (
              <p className="wi-warn">{t("Add a game account first (Game Accounts page).", "ยังไม่มีบัญชีเกม กรุณาเพิ่มในหน้า Game Accounts ก่อน")}</p>
            ) : (
              <select
                id="wi-account"
                className="wi-field"
                value={accountId}
                disabled={loading}
                onChange={(e) => {
                  setResult(null);
                  setError("");
                  onAccountChange(e.target.value);
                }}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.nickname || "Genshin Account"} - {a.uid}</option>
                ))}
              </select>
            )}
          </Step>

          <Step ring mark={2}>
            <p>{t("Read the FAQ before importing", "อ่านคำถามที่พบบ่อยก่อนนำเข้า")}</p>
            <button type="button" className="wi-pill" aria-expanded={showFaq} onClick={() => setShowFaq((v) => !v)}>
              {showFaq ? t("Hide FAQ", "ซ่อนคำถามที่พบบ่อย") : t("Open FAQ", "เปิดคำถามที่พบบ่อย")}
            </button>
            {showFaq && (
              <div className="wi-box">
                <p><strong>{t("Is it safe?", "ปลอดภัยไหม")}</strong><br />{t("The link is sent to this site's server to read your wish history. The PowerShell method runs a script from GitHub Gist, so review it first.", "ลิงก์จะถูกส่งไปที่เซิร์ฟเวอร์ของเว็บนี้เพื่อดึงประวัติ ส่วนวิธี PowerShell จะรันสคริปต์จาก GitHub Gist ควรตรวจสอบก่อนใช้")}</p>
                <p><strong>{t("The link doesn't work", "ลิงก์ใช้ไม่ได้")}</strong><br />{t("It may have expired. Open History in the game again and get a new one.", "ลิงก์อาจหมดอายุ ให้เปิดหน้า History ในเกมใหม่แล้วดึงลิงก์อีกครั้ง")}</p>
                <p><strong>{t("Will 50/50 results be filled in?", "ผล 50/50 ใส่ให้อัตโนมัติไหม")}</strong><br />{t("No. Set them yourself on the Wish History page.", "ไม่ ต้องกำหนดเองในหน้าประวัติการสุ่ม")}</p>
              </div>
            )}
          </Step>

          <Step ring mark={3}>
            <p>{t("Choose your platform", "เลือกแพลตฟอร์ม")}</p>
            <div className="wi-pills">
              {([["pc", "PC"], ["android", "Android"], ["ios", "iOS"]] as const).map(([value, label]) => (
                <button key={value} type="button" className="wi-pill" aria-pressed={platform === value} onClick={() => setPlatform(value)}>
                  {label}
                </button>
              ))}
            </div>
          </Step>

          {platform === "pc" && (
            <>
              {pcSteps.map((text, i) => <Step key={text} mark={4 + i}><p>{text}</p></Step>)}
              <Step mark={7}>
                <p>{t("Open Windows PowerShell, then paste and run this script", "เปิด Windows PowerShell แล้ววางสคริปต์นี้")}</p>
                <div className="wi-code">
                  <pre>{POWERSHELL_COMMAND}</pre>
                  <button type="button" onClick={copyCommand}>{copied ? t("Copied", "คัดลอกแล้ว") : t("Copy", "คัดลอก")}</button>
                </div>
                <p>
                  {t("You can review the script ", "ตรวจสอบสคริปต์ได้ ")}
                  <a href="https://gist.github.com/MadeBaruna/1d75c1d37d19eca71591ec8a31178235" target="_blank" rel="noreferrer">{t("here", "ที่นี่")}</a>
                </p>
              </Step>
              <Step mark={8}><p>{t("Press Enter. The link is copied to your clipboard.", "กด Enter ลิงก์จะถูกคัดลอกไว้ในคลิปบอร์ดให้")}</p></Step>
            </>
          )}
          {platform === "ios" && iosSteps.map((text, i) => <Step key={text} mark={4 + i}><p>{text}</p></Step>)}
          {platform === "android" && (
            <Step mark={4}>
              <p>{t("There is no confirmed way to get the link on Android. If you already have one (for example from a PC), paste it below.", "ยังไม่มีวิธีดึงลิงก์บน Android ที่ยืนยันได้ ถ้ามีลิงก์อยู่แล้ว (เช่น ดึงจาก PC) วางด้านล่างได้เลย")}</p>
            </Step>
          )}

          <Step ring mark={lastNumber}>
            <label htmlFor="wi-url">{t("Paste the link here", "วางลิงก์ที่นี่")}</label>
            <input
              id="wi-url"
              className="wi-field"
              value={wishUrl}
              disabled={loading}
              autoComplete="off"
              spellCheck={false}
              placeholder="https://..."
              onChange={(e) => setWishUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) void handleImport();
              }}
            />
            <div className="wi-actions">
              <button type="button" className="wi-import" onClick={handleImport} disabled={loading || !accountId}>
                <Download size={18} aria-hidden="true" />
                {loading ? t("Importing...", "กำลังนำเข้า...") : t("Import", "นำเข้า")}
              </button>
              <button type="button" className="wi-pill" onClick={onClose} disabled={loading}>{t("Cancel", "ยกเลิก")}</button>
            </div>

            <div aria-live="polite">
              {loading && <p>{t("Fetching history. Please keep this page open.", "กำลังดึงประวัติ กรุณาอย่าปิดหน้านี้")}</p>}
              {error && <p className="wi-error">{error}</p>}
              {result && (
                <div className="wi-box">
                  <p><strong>{result.message}</strong></p>
                  <dl className="wi-stats">
                    {stats.map((item) => (
                      <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>
                    ))}
                  </dl>
                  {Object.entries(result.invalidReasons ?? {}).map(([reason, count]) => (
                    <p key={reason}>{reason}: {count}</p>
                  ))}
                  {result.errors?.map((item, i) => <p key={i}>{item}</p>)}
                  {result.truncated && <p className="wi-warn">{t("The history may be incomplete.", "ประวัติอาจยังไม่ครบ")}</p>}
                </div>
              )}
            </div>
          </Step>
        </ol>
      </div>
    </dialog>,
    document.body,
  );
}
