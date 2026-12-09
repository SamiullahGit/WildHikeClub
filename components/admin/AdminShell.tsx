"use client";

import { ArrowUpRight, CreditCard, ImageIcon, LayoutDashboard, LogOut, Menu, MessageSquare, Mountain, Settings, X } from "lucide-react";
import { useWait } from "../WaitOverlay";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { LogoMark } from "../Logo";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/trips", label: "Hikes & Tours", icon: Mountain },
  { href: "/admin/bookings", label: "Bookings", icon: CreditCard },
  { href: "/admin/custom-requests", label: "Custom Quotes", icon: MessageSquare },
  { href: "/admin/gallery", label: "Gallery", icon: ImageIcon },
];


export function AdminShell({ name, children }: { name: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const wait = useWait();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const itemCls = "flex w-full items-center gap-3 rounded-full border-0 px-4 py-2.5 text-left text-[15px] font-semibold no-underline transition";
  const initials = name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const signOut = async () => {
    wait.start({ title: "Signing you out…", steps: ["Closing your session safely", "Taking you to the sign-in page"] });
    await getBrowserClient()?.auth.signOut();
    wait.stopOnNavigate();
    router.push("/login");
    router.refresh();
  };

  const sidebar = (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-5">
      <Link href="/admin" className="logo -ml-1 w-fit">
        <LogoMark />
        <span className="logo-text">
          <span className="logo-title">WILD</span>
          <span className="logo-sub">Admin portal</span>
        </span>
      </Link>

      <div className="admin-user">
        <span className="admin-user-avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="admin-user-text">
          <strong title={name}>{name}</strong>
          <small>Administrator</small>
        </span>
      </div>

      <nav aria-label="Admin" className="flex flex-col gap-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const on = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={on ? "page" : undefined}
              className={`${itemCls} ${
                on
                  ? "bg-brand text-bi shadow-[0_4px_12px_color-mix(in_srgb,var(--brand)_32%,transparent)]"
                  : "bg-transparent text-ink hover:bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] hover:text-brand"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>


      <div className="mt-auto flex flex-col gap-1 border-t border-line pt-4">
        <Link
          href="/admin/settings"
          aria-current={isActive("/admin/settings") ? "page" : undefined}
          className={`${itemCls} ${
            isActive("/admin/settings")
              ? "bg-brand text-bi shadow-[0_4px_12px_color-mix(in_srgb,var(--brand)_32%,transparent)]"
              : "bg-transparent text-ink hover:bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] hover:text-brand"
          }`}
        >
          <Settings className="h-[18px] w-[18px]" aria-hidden /> Settings
        </Link>
        <Link href="/" className={`${itemCls} bg-transparent text-ink hover:bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] hover:text-brand`}>
          <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden /> View public site
        </Link>
        <button type="button" onClick={signOut} className={`${itemCls} admin-signout`}>
          <LogOut className="h-[18px] w-[18px]" aria-hidden /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[264px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen border-r border-line bg-surface lg:block">{sidebar}</aside>

      {/* Mobile top bar + drawer */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
        <Link href="/admin" className="logo">
          <LogoMark className="lg" size={38} />
          <span className="logo-title" style={{ fontSize: 21 }}>
            WILD
          </span>
        </Link>
        <button type="button" className="mb" style={{ display: "inline-flex" }} aria-label="Open admin menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu className="h-5 w-5" />
        </button>
      </header>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-surface shadow-2xl">
            <button type="button" className="mb absolute right-3 top-3" style={{ display: "inline-flex", width: 36, height: 36 }} aria-label="Close menu" onClick={() => setOpen(false)}>
              <X className="h-4 w-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
