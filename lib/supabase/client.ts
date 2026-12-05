"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "./env";

let browserClient: SupabaseClient<Database> | null = null;

/** Browser client (session in cookies). Returns null when Supabase isn't configured. */
export function getBrowserClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured()) return null;
  if (!browserClient) {
    browserClient = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return browserClient;
}

/** Same as getBrowserClient but throws — for admin screens that require Supabase. */
export function requireBrowserClient(): SupabaseClient<Database> {
  const c = getBrowserClient();
  if (!c) throw new Error("Supabase is not configured. Add your keys to .env.local.");
  return c;
}
