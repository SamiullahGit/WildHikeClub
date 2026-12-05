"use client";

import { CalendarCheck, ChevronDown, LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";
import { useProfile, useSignOut } from "./useProfile";

/**
 * Signed-in state in the navbar: avatar + first name, opening a menu with
 * the dashboard, bookings, admin portal (admins only) and a clearly
 * separated Sign out (Nielsen #1 visibility of status, #3 user control).
 */
export function AccountMenu() {
  const { user, displayName, initials, isAdmin } = useProfile();
  const { t } = useLocale();
  const signOut = useSignOut();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        wrapRef.current?.querySelector<HTMLElement>(".acct-trigger")?.focus();
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
        const i = items.indexOf(document.activeElement as HTMLElement);
        const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
        items[next]?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const firstName = displayName.split(/\s+/)[0];

  return (
    <div className="acct-menu" ref={wrapRef}>
      <button
        type="button"
        className="acct-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t("nav.accountMenu")}: ${displayName}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="acct-mini" aria-hidden="true">
          {initials}
        </span>
        <span className="acct-name">{firstName}</span>
        <ChevronDown className="chevron" aria-hidden />
      </button>

      {open ? (
        <div className="acct-pop" role="menu" ref={menuRef} aria-label={t("nav.accountMenu")}>
          <div className="acct-pop-head">
            <span className="acct-mini lg" aria-hidden="true">
              {initials}
            </span>
            <div>
              <strong>{displayName}</strong>
              <span>{user.email}</span>
            </div>
          </div>
          {isAdmin ? (
            <Link role="menuitem" href="/admin" className="acct-item">
              <ShieldCheck aria-hidden /> {t("login.admin")}
            </Link>
          ) : null}
          {!isAdmin ? (
            <>
              <Link role="menuitem" href="/account" className="acct-item">
                <LayoutDashboard aria-hidden /> {t("nav.dashboard")}
              </Link>
              <Link role="menuitem" href="/account?view=bookings" className="acct-item">
                <CalendarCheck aria-hidden /> {t("nav.myBookings")}
              </Link>
            </>
          ) : null}
          <div className="acct-sep" role="separator" />
          <button role="menuitem" type="button" className="acct-item danger" onClick={signOut}>
            <LogOut aria-hidden /> {t("login.signOut")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
