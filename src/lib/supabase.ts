import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const supabaseUrl =
  import.meta.env['VITE_SUPABASE_URL'] ?? "https://mdltfalemremexylbizc.supabase.co";
const supabaseAnonKey =
  import.meta.env['VITE_SUPABASE_ANON_KEY'] ?? import.meta.env['ANON_KEY'] ?? "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey || "public-anon-key", {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
