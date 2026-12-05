import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginPanel } from "@/components/LoginPanel";

export const metadata: Metadata = { title: "Member Log In" };

export default function LoginPage() {
  return (
    <section className="sec auth-sec">
      <Suspense fallback={<div className="sk" style={{ height: 560, borderRadius: 24 }} />}>
        <LoginPanel />
      </Suspense>
    </section>
  );
}
