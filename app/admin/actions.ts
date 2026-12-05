"use server";

import { revalidatePath } from "next/cache";
import { getAdminProfile } from "@/lib/supabase/server";

/** Purge cached public pages after an admin edits trips, seats or gallery. */
export async function revalidatePublicSite(): Promise<void> {
  const admin = await getAdminProfile();
  if (!admin) throw new Error("Unauthorized");
  revalidatePath("/", "layout");
}
