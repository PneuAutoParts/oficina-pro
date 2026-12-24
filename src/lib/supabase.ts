import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase.gen";

// Banco próprio do projeto (não o banco gerenciado pela plataforma).
const FALLBACK_URL = "https://mdltfalemremexylbizc.supabase.co";
const FALLBACK_KEY = "sb_publishable_jQEiz4hSUIChAUaTPQg1vw_edihyr09";

const envUrl = import.meta.env['VITE_SUPABASE_URL'] as string | undefined;
const supabaseUrl = envUrl?.includes("mdltfalemremexylbizc") ? envUrl : FALLBACK_URL;
const supabaseAnonKey =
  supabaseUrl === envUrl
    ? ((import.meta.env['VITE_SUPABASE_ANON_KEY'] as string | undefined) ?? FALLBACK_KEY)
    : FALLBACK_KEY;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);
/** endereço do projeto (ex.: para montar a URL de Edge Functions como o webhook do WhatsApp) */
export const SUPABASE_URL = supabaseUrl;
export const isSupabaseConfigured = true;
