import { GalleryManager } from "@/components/admin/GalleryManager";
import { createServerSupabase } from "@/lib/supabase/server";

export default async function AdminGalleryPage() {
  const supabase = createServerSupabase()!;
  const { data, error } = await supabase.from("gallery_items").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return <GalleryManager initialItems={data ?? []} />;
}
