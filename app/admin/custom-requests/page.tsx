import { CustomRequestsManager } from "@/components/admin/CustomRequestsManager";
import { createServerSupabase } from "@/lib/supabase/server";

export default async function AdminCustomRequestsPage() {
  const supabase = createServerSupabase()!;
  const { data, error } = await supabase.from("custom_trip_requests").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return <CustomRequestsManager initialRequests={data ?? []} />;
}
