import type { Metadata } from "next";
import { Suspense } from "react";
import { Dashboard } from "@/components/Dashboard";

export const metadata: Metadata = { title: "My dashboard", robots: { index: false, follow: false } };

export default function AccountPage() {
  return (
    <section className="sec dash-sec">
      <Suspense fallback={<div className="sk" style={{ height: 520, borderRadius: 22 }} />}>
        <Dashboard />
      </Suspense>
    </section>
  );
}
