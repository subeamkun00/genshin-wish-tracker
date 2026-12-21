import { supabase } from "./supabase";
import { sortBanners, type BannerKind, type HistoryBanner } from "../data/bannerHistory";

// Banners added or corrected by an admin. They live in the banner_catalog table and are layered on top of
// the built-in list: same key = the admin's version wins, new key = a new banner.
export type CatalogRow = {
  key: string;
  version: string;
  phase: number;
  kind: BannerKind;
  title: string;
  featured: string[] | null;
  debut: boolean;
  start_date: string | null;
  end_date: string | null;
  image_url: string | null;
};

export async function fetchCatalog(): Promise<CatalogRow[]> {
  const { data, error } = await supabase
    .from("banner_catalog")
    .select("key, version, phase, kind, title, featured, debut, start_date, end_date, image_url");
  // Before the SQL is run the table does not exist; just show the built-in banners.
  if (error || !data) return [];
  return data as CatalogRow[];
}

export async function fetchIsAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from("app_admins").select("user_id").eq("user_id", userId).maybeSingle();
  return !error && !!data;
}

export function mergeBanners(base: HistoryBanner[], rows: CatalogRow[]): HistoryBanner[] {
  const map = new Map<string, HistoryBanner>(base.map((b) => [b.key, { ...b, source: "builtin" }]));
  for (const r of rows) {
    const prev = map.get(r.key);
    map.set(r.key, {
      key: r.key,
      version: r.version,
      phase: r.phase,
      kind: r.kind,
      title: r.title,
      featured: r.featured ?? [],
      debut: r.debut,
      start: r.start_date,
      end: r.end_date,
      image: prev?.image,
      imageUrl: r.image_url ?? undefined,
      source: prev ? "override" : "custom",
    });
  }
  return sortBanners([...map.values()]);
}

const ART_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_ART_BYTES = 5 * 1024 * 1024;

export const checkArt = (file: File): "type" | "size" | null =>
  !ART_TYPES[file.type] ? "type" : file.size > MAX_ART_BYTES ? "size" : null;

export async function uploadArt(file: File, folder: string): Promise<string> {
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ART_TYPES[file.type]}`;
  const { error } = await supabase.storage.from("banner-art").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return supabase.storage.from("banner-art").getPublicUrl(path).data.publicUrl;
}
