
import dotenv from "dotenv";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import { createClient } from "@supabase/supabase-js";

import {
  parseWishUrl,
  parseWishTime,
  mapBannerType,
  fetchWishPage,
  type GachaWish,
} from "./routes/wishImport.js";

dotenv.config();

const app = express();

const PORT = Number(process.env.PORT) || 3001;
const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:5173";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error("Missing Supabase environment variables.");
}

app.use(cors({
  origin: FRONTEND_URL,
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(express.json({ limit: "20kb" }));

const GACHA_TYPES = ["100", "200", "301", "302", "400", "500"];
const MAX_PAGES_PER_TYPE = 500;
const INSERT_BATCH_SIZE = 100;

type SupabaseClient = any;

interface WishInsertRow {
  game_account_id: string;
  wish_id: string;
  banner_id: null;
  banner_type: string;
  item_name: string;
  item_type: string;
  rarity: number;
  obtained_at: string;
  pity_count: null;
  is_featured: null;
  source: string;
}

interface ValidationResult {
  valid: boolean;
  reason?: string;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ตรวจสอบ Backend
app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "Genshin Wish Tracker API is running!",
  });
});

// ตรวจสอบตัวตนผู้ใช้
async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Missing access token.",
      });
      return;
    }

    const token = authorization.slice(7);

    if (!token || token.length > 10000) {
      res.status(401).json({
        success: false,
        message: "Invalid access token.",
      });
      return;
    }

    const supabase: SupabaseClient = createClient(
      SUPABASE_URL!,
      SUPABASE_KEY!,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired session.",
      });
      return;
    }

    res.locals.supabase = supabase;
    res.locals.user = data.user;

    next();
  } catch {
    res.status(500).json({
      success: false,
      message: "Authentication failed.",
    });
  }
}

// ตรวจสอบตัวตน
app.get("/api/me", requireAuth, (_req, res) => {
  const user = res.locals.user;

  res.json({
    success: true,
    user: {
      id: user.id,
      email: user.email,
    },
  });
});

// ตรวจสอบข้อมูล Wish และบอกสาเหตุที่ไม่ผ่าน
function validateWish(
  wish: GachaWish,
  expectedUid: string,
  expectedGachaType: string,
): ValidationResult {
  if (!wish || typeof wish !== "object") {
    return { valid: false, reason: "invalid_object" };
  }

  if (String(wish.uid).trim() !== String(expectedUid).trim()) {
    return { valid: false, reason: "uid_mismatch" };
  }

  const wishId = String(wish.id ?? "");

  if (!/^\d+$/.test(wishId)) {
    return { valid: false, reason: "invalid_id" };
  }

  if (
    typeof wish.name !== "string" ||
    !wish.name.trim() ||
    wish.name.length > 200
  ) {
    return { valid: false, reason: "invalid_name" };
  }

  if (!["3", "4", "5"].includes(String(wish.rank_type))) {
    return { valid: false, reason: "invalid_rarity" };
  }

  const itemType = String(wish.item_type ?? "").toLowerCase();

  if (!["character", "weapon"].includes(itemType)) {
    return { valid: false, reason: "invalid_item_type" };
  }

  try {
    parseWishTime(wish.time);
  } catch {
    return { valid: false, reason: "invalid_time" };
  }

  // ใช้ gachaType ที่ส่งไปค้นหาเป็นแหล่งอ้างอิงประเภทตู้
  // เพราะบางรูปแบบของ HoYoverse API ส่ง gacha_type ในแต่ละรายการ
  // ไม่ตรงกับ query parameter แม้ว่ารายการจะมาจากหน้าประเภทตู้นั้นก็ตาม
  if (!mapBannerType(expectedGachaType)) {
    return { valid: false, reason: "unsupported_banner_type" };
  }

  return { valid: true };
}

// บันทึกข้อมูลเป็นชุดและนับรายการซ้ำจริง
async function saveWishBatch(
  supabase: SupabaseClient,
  gameAccountId: string,
  rows: WishInsertRow[],
) {
  let imported = 0;
  let duplicates = 0;

  for (let i = 0; i < rows.length; i += INSERT_BATCH_SIZE) {
    const batch = rows.slice(i, i + INSERT_BATCH_SIZE);
    const wishIds = batch.map((row) => row.wish_id);

    const { data: existing, error: existingError } = await supabase
      .from("wish_history")
      .select("wish_id")
      .eq("game_account_id", gameAccountId)
      .in("wish_id", wishIds);

    if (existingError) {
      throw new Error(
        `Cannot check existing wishes: ${existingError.message}`,
      );
    }

    const existingIds = new Set(
      (existing ?? []).map((item: { wish_id: string | number | null }) =>
  String(item.wish_id)
),
    );

    const newRows = batch.filter(
      (row) => !existingIds.has(row.wish_id),
    );

    duplicates += batch.length - newRows.length;

    if (newRows.length === 0) {
      continue;
    }

    const { data, error } = await supabase
      .from("wish_history")
      .insert(newRows)
      .select("id");

    if (error) {
      throw new Error(
        `Supabase insert failed: ${error.message}`,
      );
    }

    const insertedCount = data?.length ?? 0;

    if (insertedCount !== newRows.length) {
      throw new Error(
        `Insert verification failed: expected ${newRows.length} rows but received ${insertedCount}. Check wish_history SELECT/INSERT RLS policies.`,
      );
    }

    imported += insertedCount;
  }

  return { imported, duplicates };
}

// Import Wish History
app.post(
  "/api/import/wishes",
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const { url, gameAccountId } = req.body ?? {};

      if (
        typeof url !== "string" ||
        typeof gameAccountId !== "string" ||
        !gameAccountId.trim()
      ) {
        res.status(400).json({
          success: false,
          message: "URL and Game Account are required.",
        });
        return;
      }

      const supabase: SupabaseClient = res.locals.supabase;

      // ตรวจสอบว่า Game Account เป็นของผู้ใช้ที่ Login
      const { data: account, error: accountError } = await supabase
        .from("game_accounts")
        .select("id, uid")
        .eq("id", gameAccountId)
        .maybeSingle();

      if (accountError || !account) {
        res.status(404).json({
          success: false,
          message: "Game Account not found or access denied.",
        });
        return;
      }

      const config = parseWishUrl(url);

      let fetched = 0;
      let imported = 0;
      let skipped = 0;
      let invalid = 0;
      let successfulRequests = 0;
      let truncated = false;

      const errors: string[] = [];
      const invalidReasons: Record<string, number> = {};
      const processedIds = new Set<string>();

      for (const gachaType of GACHA_TYPES) {
        let endId = "0";
        const seenCursors = new Set<string>();
        let completed = false;

        try {
          for (let page = 0; page < MAX_PAGES_PER_TYPE; page++) {
            const wishes: GachaWish[] = await fetchWishPage(
              config,
              gachaType,
              endId,
            );

            successfulRequests++;

            if (wishes.length === 0) {
              completed = true;
              break;
            }

            fetched += wishes.length;

            const rows: WishInsertRow[] = [];

            for (const wish of wishes) {
              const validation = validateWish(
                wish,
                String(account.uid),
                gachaType,
              );

              if (!validation.valid) {
                invalid++;

                const reason = validation.reason ?? "unknown";

                invalidReasons[reason] =
                  (invalidReasons[reason] ?? 0) + 1;

                continue;
              }

              const wishId = String(wish.id);
              const uniqueKey = `${gameAccountId}:${wishId}`;

              if (processedIds.has(uniqueKey)) {
                skipped++;
                continue;
              }

              processedIds.add(uniqueKey);

              rows.push({
                game_account_id: gameAccountId,
                wish_id: wishId,
                banner_id: null,
                banner_type: mapBannerType(gachaType)!, 
                item_name: wish.name.trim(),
                item_type: wish.item_type.toLowerCase(),
                rarity: Number(wish.rank_type),
                obtained_at: parseWishTime(wish.time),
                pity_count: null,
                is_featured: null,
                source: "import",
              });
            }

            if (rows.length > 0) {
              const saved = await saveWishBatch(
                supabase,
                gameAccountId,
                rows,
              );

              imported += saved.imported;
              skipped += saved.duplicates;
            }

            const lastWish = wishes[wishes.length - 1];
            const lastId = String(lastWish?.id ?? "");

            if (
              wishes.length < 20 ||
              !lastId ||
              lastId === endId
            ) {
              completed = true;
              break;
            }

            if (seenCursors.has(lastId)) {
              truncated = true;
              errors.push(
                `Gacha type ${gachaType}: repeated pagination cursor; import stopped to prevent duplicates.`,
              );
              completed = true;
              break;
            }

            seenCursors.add(lastId);
            endId = lastId;

            // เว้นระยะระหว่างคำขอ
            await wait(1500);
          }

          if (!completed) {
            truncated = true;
            errors.push(
              `Gacha type ${gachaType}: reached the page limit.`,
            );
          }
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : "Unknown error";

          errors.push(`Gacha type ${gachaType}: ${message}`);
        }

        // เว้นระยะระหว่างประเภทตู้
        await wait(1500);
      }

      if (successfulRequests === 0) {
        res.status(502).json({
          success: false,
          message: "Unable to retrieve wish history from HoYoverse.",
          fetched,
          imported,
          skipped,
          invalid,
          invalidReasons,
          errors,
          truncated,
        });
        return;
      }

      res.json({
        success: errors.length === 0 && invalid === 0,
        message:
          imported > 0
            ? "Wish history imported. Check warnings for incomplete data."
            : fetched > 0
              ? "Data was fetched but no new records were saved. Check invalid reasons, duplicates, and database permissions."
              : "No wish records were found.",
        fetched,
        imported,
        skipped,
        invalid,
        invalidReasons,
        truncated,
        errors,
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Import failed.",
      });
    }
  },
);

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
