import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const GACHA_TYPES = ["100", "200", "301", "302", "400", "500"];
const PAGE_SIZE = 20;
const MAX_PAGES_PER_TYPE = 500;
const ALLOWED_HOSTS = new Set(["hk4e-api-os.hoyoverse.com", "public-operation-hk4e-sg.hoyoverse.com", "hk4e-api-os.mihoyo.com"]);
const ALLOWED_PATHS = new Set(["/event/gacha_info/api/getGachaLog", "/gacha_info/api/getGachaLog"]);
const ALLOWED_LANGUAGES = new Set(["en-us", "en", "th-th", "ja-jp", "zh-cn", "zh-tw", "ko-kr", "fr-fr", "de-de", "ru-ru", "es-es", "pt-pt", "vi-vn"]);
type Wish = { uid: string | number; id: string | number; name: string; item_type: string; rank_type: string | number; time: string };
type CursorState = { endId: string; pages: number; done: boolean };
const json = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
function parseUrl(raw: string) {
  if (typeof raw !== "string" || raw.length > 12000) throw new Error("Invalid Wish History URL.");
  const u = new URL(raw.trim());
  if (u.protocol !== "https:" || !ALLOWED_HOSTS.has(u.hostname.toLowerCase()) || !ALLOWED_PATHS.has(u.pathname) || u.username || u.password || u.port) throw new Error("Unsupported Wish History URL.");
  const authkey = u.searchParams.get("authkey");
  if (!authkey || authkey.length < 20 || authkey.length > 8000) throw new Error("Invalid or missing authkey.");
  const rawLang = (u.searchParams.get("lang") ?? "en-us").trim().toLowerCase().replace(/_/g, "-");
  return { authkey, lang: ALLOWED_LANGUAGES.has(rawLang) ? rawLang : "en-us", host: u.hostname.toLowerCase(), path: u.pathname, gameBiz: u.searchParams.get("game_biz"), region: u.searchParams.get("region") };
}
function banner(type: string) { if (["301", "400"].includes(type)) return "character_event"; if (type === "302") return "weapon_event"; if (["100", "200"].includes(type)) return "standard"; if (type === "500") return "chronicled_wish"; return null; }
function parseTime(value: string) { const m = typeof value === "string" && value.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/); if (!m) throw new Error("invalid_time"); const d = new Date(value.replace(" ", "T") + "Z"); if (Number.isNaN(d.getTime())) throw new Error("invalid_time"); return d.toISOString(); }
async function fetchPage(c: ReturnType<typeof parseUrl>, type: string, endId: string) {
  const u = new URL(c.path, `https://${c.host}`);
  for (const [k,v] of Object.entries({ authkey:c.authkey, authkey_ver:"1", sign_type:"2", auth_appid:"webview_gacha", init_type:type, lang:c.lang, gacha_type:type, page:"1", size:String(PAGE_SIZE), end_id:endId || "0" })) u.searchParams.set(k,v);
  if (c.gameBiz) u.searchParams.set("game_biz",c.gameBiz); if (c.region) u.searchParams.set("region",c.region);
  let last = "HoYoverse request failed.";
  for (let attempt=0; attempt<3; attempt++) {
    const controller = new AbortController(); const timer = setTimeout(()=>controller.abort(), 18000);
    try {
      const r = await fetch(u, { headers:{ Accept:"application/json", "User-Agent":"Mozilla/5.0" }, signal:controller.signal, redirect:"error" });
      if (r.status === 429) { last="HoYoverse rate limit reached (429)."; if (attempt<2) { await new Promise(res=>setTimeout(res, 1500*(attempt+1))); continue; } throw new Error(last); }
      if (!r.ok) throw new Error(`HoYoverse API request failed (${r.status}).`);
      const payload = await r.json();
      if (payload.retcode !== 0) { last=payload.message || "HoYoverse API error."; if (/visit too frequently|频繁|too frequent/i.test(last) && attempt<2) { await new Promise(res=>setTimeout(res,1500*(attempt+1))); continue; } throw new Error(last); }
      if (!Array.isArray(payload?.data?.list)) throw new Error("Invalid Wish History response.");
      return payload.data.list as Wish[];
    } catch (e) { if (e instanceof Error && e.name === "AbortError") throw new Error("Wish History request timed out."); throw e; }
    finally { clearTimeout(timer); }
  }
  throw new Error(last);
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers:corsHeaders });
  if (req.method !== "POST") return json(405,{success:false,message:"Method not allowed."});
  const url = Deno.env.get("SUPABASE_URL"); const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return json(500,{success:false,message:"Supabase function environment is missing."});
  const auth = req.headers.get("Authorization") ?? ""; const token = auth.replace(/^Bearer\s+/i, "");
  if (!token || token.length > 10000) return json(401,{success:false,message:"Missing or invalid access token."});
  const supabase = createClient(url, anon, { global:{ headers:{ Authorization:`Bearer ${token}` } }, auth:{ autoRefreshToken:false,persistSession:false } });
  const {data:userData,error:userError}=await supabase.auth.getUser(token);
  if (userError || !userData.user) return json(401,{success:false,message:"Invalid or expired session."});
  let body: any; try { body=await req.json(); } catch { return json(400,{success:false,message:"Invalid request body."}); }
  if (typeof body?.url !== "string" || typeof body?.gameAccountId !== "string" || !body.gameAccountId.trim()) return json(400,{success:false,message:"URL and Game Account are required."});
  let config; try { config=parseUrl(body.url); } catch(e) { return json(400,{success:false,message:e instanceof Error?e.message:"Invalid URL."}); }
  const {data:account,error:accountError}=await supabase.from("game_accounts").select("id,uid").eq("id",body.gameAccountId).maybeSingle();
  if (accountError || !account) return json(404,{success:false,message:"Game Account not found or access denied."});
  const incoming = body.cursors && typeof body.cursors === "object" ? body.cursors as Record<string,CursorState> : {};
  const cursors: Record<string,CursorState> = {}; let fetched=0, imported=0, skipped=0, invalid=0; const invalidReasons:Record<string,number>={}; const errors:string[]=[];
  for (const type of GACHA_TYPES) {
    const old=incoming[type]; const state:CursorState={ endId:typeof old?.endId === "string"?old.endId:"0", pages:Number.isInteger(old?.pages)?old.pages:0, done:old?.done===true };
    if (state.done) { cursors[type]=state; continue; }
    if (state.pages >= MAX_PAGES_PER_TYPE) { state.done=true; cursors[type]=state; continue; }
    try {
      const wishes=await fetchPage(config,type,state.endId); state.pages++;
      fetched += wishes.length;
      const rows:any[]=[]; const localIds=new Set<string>();
      for (const wish of wishes) {
        let reason="";
        if (!wish || String(wish.uid).trim() !== String(account.uid).trim()) reason="uid_mismatch";
        else if (!/^\d+$/.test(String(wish.id ?? ""))) reason="invalid_id";
        else if (typeof wish.name !== "string" || !wish.name.trim() || wish.name.length>200) reason="invalid_name";
        else if (!["3","4","5"].includes(String(wish.rank_type))) reason="invalid_rarity";
        else if (!["character","weapon"].includes(String(wish.item_type ?? "").toLowerCase())) reason="invalid_item_type";
        let obtainedAt=""; if (!reason) { try { obtainedAt=parseTime(wish.time); } catch { reason="invalid_time"; } }
        const bannerType=banner(type); if (!reason && !bannerType) reason="unsupported_banner_type";
        if (reason) { invalid++; invalidReasons[reason]=(invalidReasons[reason]??0)+1; continue; }
        const id=String(wish.id); if (localIds.has(id)) { skipped++; continue; } localIds.add(id);
        rows.push({game_account_id:body.gameAccountId,wish_id:id,banner_id:null,banner_type:bannerType,item_name:wish.name.trim(),item_type:wish.item_type.toLowerCase(),rarity:Number(wish.rank_type),obtained_at:obtainedAt,pity_count:null,is_featured:null,source:"import"});
      }
      if (rows.length) {
        const ids=rows.map(r=>r.wish_id); const {data:existing,error:checkError}=await supabase.from("wish_history").select("wish_id").eq("game_account_id",body.gameAccountId).in("wish_id",ids);
        if (checkError) throw new Error(`Cannot check existing wishes: ${checkError.message}`);
        const existingIds=new Set((existing??[]).map((x:any)=>String(x.wish_id))); const fresh=rows.filter(r=>!existingIds.has(r.wish_id)); skipped += rows.length-fresh.length;
        for(let i=0;i<fresh.length;i+=100) { const batch=fresh.slice(i,i+100); const {data,error}=await supabase.from("wish_history").insert(batch).select("id"); if(error) throw new Error(`Supabase insert failed: ${error.message}`); imported += data?.length??0; }
      }
      const last=String(wishes[wishes.length-1]?.id??"");
      if (wishes.length<PAGE_SIZE || !last || last===state.endId) state.done=true; else state.endId=last;
    } catch(e) { errors.push(`Gacha type ${type}: ${e instanceof Error?e.message:"Unknown error"}`); }
    cursors[type]=state;
  }
  const completed=GACHA_TYPES.every(t=>cursors[t]?.done===true);
  return json(200,{success:errors.length===0 && invalid===0,completed,cursors,fetched,imported,skipped,invalid,invalidReasons,errors,message:errors.length?"Some wish categories could not be processed.":completed?"Wish history import completed.":"Import is continuing."});
});
