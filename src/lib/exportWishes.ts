
export type ExportWish = {
  id: string;
  item_name: string;
  item_type: string;
  rarity: number;
  banner_type: string;
  obtained_at: string;
};

function downloadFile(
  content: string,
  filename: string,
  mimeType: string
) {
  const blob = new Blob([content], {
    type: mimeType,
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Give the browser time to start the download before revoking the URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCSV(value: string | number) {
  let text = String(value);

  // Prevent spreadsheet formula execution for untrusted text fields.
  if (/^[\\s]*[=+@\\-]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function exportWishesCSV(
  wishes: ExportWish[],
  uid: string
) {
  const headers = [
    "ID",
    "Item Name",
    "Item Type",
    "Rarity",
    "Banner Type",
    "Obtained At",
  ];

  const rows = wishes.map((wish) => [
    wish.id,
    wish.item_name,
    wish.item_type,
    wish.rarity,
    wish.banner_type,
    wish.obtained_at,
  ]);

  const csv = [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) => row.map(escapeCSV).join(",")),
  ].join("\r\n");

  // BOM ช่วยให้ Excel อ่านภาษาไทยได้ถูกต้อง
  const content = "\uFEFF" + csv;

  downloadFile(
    content,
    `genshin-wishes-${uid}.csv`,
    "text/csv;charset=utf-8;"
  );
}

export function exportWishesJSON(
  wishes: ExportWish[],
  uid: string
) {
  const backup = {
    application: "Genshin Wish Tracker",
    exported_at: new Date().toISOString(),
    uid,
    total_wishes: wishes.length,
    wishes,
  };

  downloadFile(
    JSON.stringify(backup, null, 2),
    `genshin-wishes-${uid}.json`,
    "application/json;charset=utf-8;"
  );
}
