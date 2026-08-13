import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as cloudSupabase } from "@/integrations/supabase/client";
import type { Database } from "@/types/database";

export const supabase = cloudSupabase as unknown as SupabaseClient<Database>;
export const isSupabaseConfigured = true;
