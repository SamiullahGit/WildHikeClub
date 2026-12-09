import { AdminSettings } from "@/components/admin/AdminSettings";
import { createServerSupabase, getAdminProfile } from "@/lib/supabase/server";

export default async function AdminSettingsPage() {
  const profile = (await getAdminProfile())!; // the admin layout has already checked this
  const { data } = await createServerSupabase()!.auth.getUser();
  return <AdminSettings profile={profile} email={data.user?.email ?? ""} />;
}
