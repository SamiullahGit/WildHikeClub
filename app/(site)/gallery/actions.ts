"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * After a member rates a place, rebuild the cached gallery pages so the new
 * average shows straight away instead of after the 60-second cache.
 * Signed-in members only.
 */
export async function refreshPlaceRatings(slug: string): Promise<void> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return;
  const supabase = createServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user) return;
  revalidatePath("/gallery");
  revalidatePath(`/gallery/${slug}`);
}
