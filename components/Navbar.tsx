"use client";

import { CalendarCheck, CircleUserRound, Compass, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SHOW_GALLERY } from "@/lib/config";
import type { DictKey } from "@/lib/i18n";
import { useOpenAccessibilityPanel } from "./AccessibilityPanel";
import { AccountMenu } from "./AccountMenu";
import { useDisplayPrefs } from "./DisplayPrefs";
import { countryName } from "./FlagIcon";
import { LocaleModal, type PickerMode } from "./LocaleModal";
import { useLocale } from "./LocaleProvider";
import { LogoMark } from "./Logo";
import { UniversalAccessIcon } from "./UniversalAccessIcon";
import { useProfile } from "./useProfile";

const LINKS = ([
  { href: "/", key: "nav.home" },
  { href: "/hikes", key: "nav.hikes" },
  { href: "/tours", key: "nav.tours" },
  { href: "/gallery", key: "nav.gallery" },
  { href: "/about", key: "nav.about" },
] as { href: string; key: DictKey }[]).filter((l) => SHOW_GALLERY || l.href !== "/gallery");

function Chevron() {
  return (
    <svg className="chevron" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 4.5L6 8l3.5-3.5" />
    </svg>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const { lang, currency, t } = useLocale();
  const { user, isAdmin } = useProfile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [picker, setPicker] = useState<PickerMode | null>(null);
  const openA11y = useOpenAccessibilityPanel();
  const { isCustomized } = useDisplayPrefs();

  const menuBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => setMenuOpen(false), [pathname]);

  // Esc closes the phone menu and puts focus back on the menu button (H3 user control).
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuBtn.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const region = `${t("nav.region")}: ${countryName(currency)}`;

  return (
    <>
      <nav className="site-nav" aria-label="Main">
        <Link className="logo" href="/" aria-label="WILD Hike Club home">
          <LogoMark />
          <span className="logo-text">
            <span className="logo-title">WILD</span>{" "}
            <span className="logo-sub">Hike Club</span>
          </span>
        </Link>

        <ul id="nl" className={menuOpen ? "open" : undefined}>
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className={isActive(l.href) ? "on" : undefined} aria-current={isActive(l.href) ? "page" : undefined}>
                {t(l.key)}
              </Link>
            </li>
          ))}
          {/* Log in is hidden in the header on small screens — surface it in the drawer instead */}
          {user ? (
            <li className="min-[641px]:hidden">
              <Link href="/account?view=bookings" className="nav-drawer-bookings">
                <CalendarCheck aria-hidden /> {t("nav.myBookings")}
              </Link>
            </li>
          ) : null}
          <li className="min-[641px]:hidden">
            {user ? (
              <Link href={isAdmin ? "/admin" : "/account"} className={isActive("/account") ? "on" : undefined}>
                {isAdmin ? t("login.admin") : t("nav.dashboard")}
              </Link>
            ) : (
              <Link href="/login" className={isActive("/login") ? "on" : undefined}>
                {t("nav.loginOrSignup")}
              </Link>
            )}
          </li>
          {/* Phones: language, currency, accessibility and "Plan a trip" live in the menu so the header stays uncluttered */}
          <li className="nav-drawer-extra">
            <div className="nav-drawer-settings">
              <button type="button" onClick={() => { setMenuOpen(false); setPicker("language"); }} aria-haspopup="dialog">
                <small>{t("picker.language")}</small>
                <span>
                  {lang} <Chevron />
                </span>
              </button>
              <button type="button" onClick={() => { setMenuOpen(false); setPicker("currency"); }} aria-haspopup="dialog">
                <small>{t("picker.currency")}</small>
                <span>
                  {currency} <Chevron />
                </span>
              </button>
              <button type="button" onClick={() => { setMenuOpen(false); openA11y(); }} aria-haspopup="dialog" aria-pressed={isCustomized} className="wide">
                <UniversalAccessIcon strokeWidth={2} aria-hidden />
                <span>{t("a11y.open")}</span>
              </button>
            </div>
            <Link className="plan-link nav-drawer-plan" href="/custom">
              <Compass strokeWidth={2.3} aria-hidden />
              <span>{t("nav.plan")}</span>
            </Link>
          </li>
        </ul>

        <div className="nav-actions">
          <div className="locale-bar" role="group" aria-label="Region, Language, and Currency">
            <button type="button" className="locale-btn" aria-haspopup="dialog" aria-label={`${t("picker.language")}: ${lang}`} onClick={() => setPicker("language")}>
              <span>{lang}</span>
              <Chevron />
            </button>
            <span className="locale-sep" aria-hidden="true" />
            <button type="button" className="locale-btn cur-btn" aria-haspopup="dialog" title={region} aria-label={`${t("picker.currency")}: ${currency}. ${region}`} onClick={() => setPicker("currency")}>
              <span>{currency}</span>
              <Chevron />
            </button>
            <button
              type="button"
              className="locale-btn a11y-btn"
              aria-haspopup="dialog"
              aria-label={t("a11y.open")}
              title={t("a11y.open")}
              aria-pressed={isCustomized}
              onClick={openA11y}
            >
              <UniversalAccessIcon strokeWidth={2} aria-hidden />
            </button>
          </div>

          <Link className="plan-link" href="/custom">
            <Compass strokeWidth={2.3} aria-hidden />
            <span>{t("nav.plan")}</span>
          </Link>

          {user ? (
            <>
              {/* Usability test: members couldn't find their bookings inside the name menu, so it gets its own visible button. */}
              <Link className="login-link my-bookings-link" href="/account?view=bookings">
                <CalendarCheck aria-hidden />
                <span>{t("nav.myBookings")}</span>
              </Link>
              <AccountMenu />
            </>
          ) : (
            <Link className="login-link" href="/login" title={t("nav.loginOrSignup")}>
              <CircleUserRound aria-hidden />
              <span>{t("auth.tabSignIn")}</span>
            </Link>
          )}

          <button
            type="button"
            className="mb"
            ref={menuBtn}
            aria-expanded={menuOpen}
            aria-controls="nl"
            aria-label={t("nav.menu")}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X width={20} height={20} strokeWidth={2.2} /> : <Menu width={20} height={20} strokeWidth={2.2} />}
          </button>
        </div>
      </nav>

      <LocaleModal mode={picker} onClose={() => setPicker(null)} />
    </>
  );
}
