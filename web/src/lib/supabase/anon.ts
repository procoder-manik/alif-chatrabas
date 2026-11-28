import "server-only";
import { createClient as createSupabase } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "./config";

/**
 * Cookie-less client for public data (what any visitor may see). It does not read the
 * request, so it can run inside `"use cache"` functions and the result is shared by all visitors.
 */
export function createAnonClient() {
  if (!isSupabaseConfigured) return null;
  return createSupabase<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
