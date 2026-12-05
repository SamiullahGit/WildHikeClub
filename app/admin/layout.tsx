import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { LogoMark } from "@/components/Logo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createServerSupabase, getAdminProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function Gate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-bg p-6">
      <div className="w-full max-w-md rounded-[22px] border border-line bg-surface p-8 text-center">
        <LogoMark size={64} className="mx-auto mb-4 block" />
        <h1 className="mb-2 text-2xl">{title}</h1>
        <div className="text-muted">{children}</div>
      </div>
    </div>
  );
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    return (
      <Gate title="Connect Supabase">
        <p>
          Add <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> to <code>.env.local</code>, then restart the dev server.
        </p>
      </Gate>
    );
  }

  const profile = await getAdminProfile();
  if (!profile) {
    const supabase = createServerSupabase();
    const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
    return (
      <Gate title={data.user ? "Admins only" : "Please sign in"}>
        <p>
          {data.user
            ? "Your account doesn't have admin access. Ask an existing admin to promote you (see README)."
            : "Sign in with an admin account to manage trips and bookings."}
        </p>
        <Link className="btn mt-4" href={data.user ? "/" : "/login?next=/admin"}>
          {data.user ? "Back to site" : "Log in"}
        </Link>
      </Gate>
    );
  }

  return (
    <AdminShell name={profile.full_name || "Admin"}>
      {children}
    </AdminShell>
  );
}

