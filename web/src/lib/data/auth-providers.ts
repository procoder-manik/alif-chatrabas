import "server-only";
import { cacheLife } from "next/cache";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/config";

export type AuthProviders = { google: boolean; facebook: boolean };

/** Which social logins are switched on in Supabase (Authentication → Providers). Buttons show only for those. */
export async function getAuthProviders(): Promise<AuthProviders> {
  "use cache";
  cacheLife("minutes");
  if (!isSupabaseConfigured) return { google: false, facebook: false };
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } });
    if (!r.ok) return { google: false, facebook: false };
    const j = (await r.json()) as { external?: Record<string, boolean> };
    return { google: Boolean(j.external?.google), facebook: Boolean(j.external?.facebook) };
  } catch {
    return { google: false, facebook: false };
  }
}
