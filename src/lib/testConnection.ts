
import { supabase } from "./supabase";

export async function testConnection() {
  const { data, error } = await supabase
    .from("game_accounts")
    .select("id")
    .limit(1);

  if (error) {
    console.error("Supabase connection failed:", error.message);
    return false;
  }

  console.log("Supabase connected successfully!", data);
  return true;
}
