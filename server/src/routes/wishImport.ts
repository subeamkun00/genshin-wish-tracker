
export interface GachaWish {
  uid: string | number;
  gacha_type: string | number;
  id: string | number;
  name: string;
  item_type: string;
  rank_type: string | number;
  time: string;
}

interface GachaResponse {
  retcode: number;
  message: string;
  data?: {
    list: GachaWish[];
  };
}

export interface WishUrlConfig {
  authkey: string;
  lang: string;
  endpointPath: string;
  host: string;
  gameBiz: string | null;
  region: string | null;
}

const ALLOWED_HOSTS = new Set([
  "hk4e-api-os.hoyoverse.com",
  "public-operation-hk4e-sg.hoyoverse.com",
  "hk4e-api-os.mihoyo.com",
]);

const ALLOWED_PATHS = new Set([
  "/event/gacha_info/api/getGachaLog",
  "/gacha_info/api/getGachaLog",
]);

const ALLOWED_LANGUAGES = new Set([
  "en-us", "en", "th-th", "ja-jp",
  "zh-cn", "zh-tw", "ko-kr", "fr-fr",
  "de-de", "ru-ru", "es-es", "pt-pt", "vi-vn",
]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseWishUrl(rawUrl: string): WishUrlConfig {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new Error("Please enter a valid Wish History URL.");
  }

  if (rawUrl.length > 12000) {
    throw new Error("Wish History URL is too long.");
  }

  let url: URL;

  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid Wish History URL.");
  }

  if (url.protocol !== "https:") {
    throw new Error("Only HTTPS Wish History URLs are allowed.");
  }

  if (!ALLOWED_HOSTS.has(url.hostname.toLowerCase())) {
    throw new Error("Unsupported Wish History URL host.");
  }

  if (!ALLOWED_PATHS.has(url.pathname)) {
    throw new Error("Unsupported Wish History URL path.");
  }

  if (url.username || url.password || url.port) {
    throw new Error("Invalid Wish History URL.");
  }

  const authkey = url.searchParams.get("authkey");

  if (!authkey || authkey.length < 20 || authkey.length > 8000) {
    throw new Error("Invalid or missing authkey.");
  }

  const rawLang = (
    url.searchParams.get("lang") ?? "en-us"
  )
    .trim()
    .toLowerCase()
    .replace(/_/g, "-");

  const lang = ALLOWED_LANGUAGES.has(rawLang)
    ? rawLang
    : "en-us";

  return {
    authkey,
    lang,
    endpointPath: url.pathname,
    host: url.hostname.toLowerCase(),
    gameBiz: url.searchParams.get("game_biz"),
    region: url.searchParams.get("region"),
  };
}

export function mapBannerType(gachaType: string): string | null {
  switch (gachaType) {
    case "301":
    case "400":
      return "character_event";

    case "302":
      return "weapon_event";

    case "100":
    case "200":
      return "standard";

    case "500":
      return "chronicled_wish";

    default:
      return null;
  }
}

/**
 * แปลงเวลาจาก API เป็น ISO Date
 * รูปแบบเวลาที่ API ส่งมา: YYYY-MM-DD HH:mm:ss
 */
export function parseWishTime(time: string): string {
  if (typeof time !== "string") {
    throw new Error("Invalid wish time.");
  }

  const match = time.match(
    /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/,
  );

  if (!match) {
    throw new Error("Invalid wish time format.");
  }

  const date = new Date(`${time.replace(" ", "T")}Z`);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid wish date.");
  }

  return date.toISOString();
}

export async function fetchWishPage(
  config: WishUrlConfig,
  gachaType: string,
  endId: string,
): Promise<GachaWish[]> {
  const endpoint = new URL(
    config.endpointPath,
    `https://${config.host}`,
  );

  const params = endpoint.searchParams;

  params.set("authkey", config.authkey);
  params.set("authkey_ver", "1");
  params.set("sign_type", "2");
  params.set("auth_appid", "webview_gacha");
  params.set("init_type", gachaType);
  params.set("lang", config.lang);
  params.set("gacha_type", gachaType);
  params.set("page", "1");
  params.set("size", "20");
  params.set("end_id", endId || "0");

  if (config.gameBiz) {
    params.set("game_biz", config.gameBiz);
  }

  if (config.region) {
    params.set("region", config.region);
  }

  // ลองใหม่สูงสุด 3 ครั้งเมื่อ API จำกัดความถี่
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 20000);

    try {
      const response = await fetch(endpoint.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "Mozilla/5.0",
        },
        signal: controller.signal,
        redirect: "error",
      });

      if (response.status === 429) {
        if (attempt < 2) {
          await delay(3000 * (attempt + 1));
          continue;
        }

        throw new Error("HoYoverse rate limit reached (429).");
      }

      if (!response.ok) {
        throw new Error(
          `HoYoverse API request failed (${response.status}).`,
        );
      }

      const result = (await response.json()) as GachaResponse;

      if (result.retcode !== 0) {
        const message = result.message || "HoYoverse API error.";

        if (
          /visit too frequently|频繁|too frequent/i.test(message) &&
          attempt < 2
        ) {
          await delay(3000 * (attempt + 1));
          continue;
        }

        throw new Error(message);
      }

      if (!result.data || !Array.isArray(result.data.list)) {
        throw new Error("Invalid Wish History response.");
      }

      return result.data.list;
    } catch (error) {
      if (
        error instanceof Error &&
        error.name === "AbortError"
      ) {
        throw new Error("Wish History request timed out.");
      }

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error("HoYoverse API request failed after retries.");
}
