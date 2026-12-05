"use client";

import { btn } from "@/components/admin/ui";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-[20px] border border-line bg-surface p-8">
      <h1 className="mb-2 text-2xl">Something went wrong</h1>
      <p className="text-muted">{error.message || "The data couldn't be loaded."}</p>
      <p className="text-sm text-muted">Check that supabase/schema.sql has been run and your account has the admin role.</p>
      <button type="button" className={btn.primary} onClick={reset}>
        Try again
      </button>
    </div>
  );
}
