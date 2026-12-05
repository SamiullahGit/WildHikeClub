import { TripsManager } from "@/components/admin/TripsManager";
import { createServerSupabase } from "@/lib/supabase/server";

export default async function AdminTripsPage() {
  const supabase = createServerSupabase()!;
  const { data, error } = await supabase.from("trips").select("*").order("start_date", { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return <TripsManager initialTrips={data ?? []} />;
}
