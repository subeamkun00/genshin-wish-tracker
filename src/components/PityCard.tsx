import { useLanguage } from "../contexts/LanguageContext";
type PityCardProps = {
  title: string;
  pity: number;
  maxPity: number;
  status: string;
  softPityStart: number;
  hasFiveStar: boolean;
  isSoftPity: boolean;
};

export default function PityCard({
  title,
  pity,
  maxPity,
  status,
  softPityStart,
  hasFiveStar,
  isSoftPity,
}: PityCardProps) {
  const { t } = useLanguage();
  const progress = Math.min((pity / maxPity) * 100, 100);

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold text-gray-800">{title}</h3>
        <span
          className={`text-xs font-medium ${
            isSoftPity ? "text-amber-600" : "text-purple-600"
          }`}
        >
          {isSoftPity ? t('Soft Pity', 'Soft Pity') : status}
        </span>
      </div>

      <div className="mt-5 flex items-end justify-between gap-2">
        <p className="text-3xl font-bold text-gray-900">
          {pity}
          <span className="text-base font-normal text-gray-400">
            {" "}/ {maxPity}
          </span>
        </p>
        <p className="text-sm text-gray-400">
          {Math.max(maxPity - pity, 0)} {t("remaining", "ครั้งที่เหลือ")}
        </p>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
        <div
          className={`h-full rounded-full transition-all ${
            isSoftPity ? "bg-amber-400" : "bg-purple-500"
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-3 text-xs text-gray-500">
        {hasFiveStar ? (
          <>
            {t("Soft Pity starts around", "Soft Pity เริ่มประมาณ")} {softPityStart} {t("wishes.", "ครั้ง")}.
            {isSoftPity && (
              <p className="mt-1 font-medium text-amber-600">
                คุณเข้าสู่ช่วง Soft Pity แล้ว
              </p>
            )}
          </>
        ) : (
          <p className="text-amber-600">
            ไม่พบ 5★ ในประวัติที่มีอยู่ Pity อาจไม่ตรงกับค่าจริง
          </p>
        )}
      </div>
    </div>
  );
}
