"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { SITE, whatsappLink } from "@/lib/config";
import { useOpenAccessibilityPanel } from "./AccessibilityPanel";
import { useLocale } from "./LocaleProvider";
import { LogoMark } from "./Logo";
import { PaymentDetailsModal } from "./PaymentDetailsModal";
import { useToast } from "./Toast";

export function Footer() {
  const [payOpen, setPayOpen] = useState(false);
  const toast = useToast();
  const { t } = useLocale();
  const openA11y = useOpenAccessibilityPanel();

  // No newsletter table is part of the spec, so subscribing hands off to WhatsApp.
  const onSubscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get("email")?.toString() ?? "";
    window.open(whatsappLink(SITE.whatsappNumber, `Hi WILD! Please add me to trip updates: ${email}`), "_blank", "noopener");
    toast({ title: "WhatsApp", description: t("footer.updates") });
    e.currentTarget.reset();
  };

  return (
    <>
      <footer className="site-footer">
        <div>
          <LogoMark size={64} className="footer-lg" title="WILD Hike Club" />
          <br />
          <span style={{ opacity: 0.8 }}>
            {t("footer.tagline")}
            <br />
            {SITE.cities}
          </span>
          <a href={SITE.instagram} target="_blank" rel="noopener noreferrer">
            Instagram: @wildhikeclub
          </a>
          <a href={whatsappLink(SITE.whatsappNumber, "Hi WILD Hike Club!")} target="_blank" rel="noopener noreferrer">
            {t("footer.whatsapp")}
          </a>
        </div>
        <div>
          <h3>{t("footer.explore")}</h3>
          <Link href="/tours">{t("nav.tours")}</Link>
          <Link href="/hikes">{t("nav.hikes")}</Link>
          <Link href="/gallery">{t("nav.gallery")}</Link>
          <Link href="/custom">{t("footer.customTrip")}</Link>
        </div>
        <div>
          <h3>{t("footer.help")}</h3>
          <button type="button" className="link-btn" onClick={() => setPayOpen(true)}>
            {t("footer.payment")}
          </button>
          <button type="button" className="link-btn" onClick={openA11y}>
            {t("a11y.open")}
          </button>
          <Link href="/about">{t("footer.faq")}</Link>
          <Link href="/about">{t("nav.about")}</Link>
        </div>
        <form onSubmit={onSubscribe}>
          <h3>{t("footer.updates")}</h3>
          <input type="email" name="email" required placeholder={t("footer.email")} aria-label={t("footer.email")} />
          <label style={{ fontSize: 13, opacity: 0.8 }}>
            <input type="checkbox" required style={{ marginInlineEnd: 6 }} />
            {t("footer.consent")}
          </label>
          <br />
          <br />
          <button className="btn" type="submit">
            {t("footer.subscribe")}
          </button>
        </form>
      </footer>
      <PaymentDetailsModal open={payOpen} onClose={() => setPayOpen(false)} />
    </>
  );
}
