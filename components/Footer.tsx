"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { SHOW_GALLERY, SITE, whatsappLink } from "@/lib/config";
import { useOpenAccessibilityPanel } from "./AccessibilityPanel";
import { useLocale } from "./LocaleProvider";
import { LogoMark } from "./Logo";
import { RefundPolicyModal } from "./RefundPolicy";
import { SocialLinks } from "./SocialLinks";

export function Footer() {
  const [refundOpen, setRefundOpen] = useState(false);
  const { t } = useLocale();
  const openA11y = useOpenAccessibilityPanel();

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
          <SocialLinks />
        </div>
        <div>
          <h2>{t("footer.explore")}</h2>
          <Link href="/tours">{t("nav.tours")}</Link>
          <Link href="/hikes">{t("nav.hikes")}</Link>
          {SHOW_GALLERY ? <Link href="/gallery">{t("nav.gallery")}</Link> : null}
          <Link href="/custom">{t("footer.customTrip")}</Link>
        </div>
        <div>
          <h2>{t("footer.help")}</h2>
          <button type="button" className="link-btn" onClick={() => setRefundOpen(true)}>
            {t("footer.refunds")}
          </button>
          <button type="button" className="link-btn" onClick={openA11y}>
            {t("a11y.open")}
          </button>
          <Link href="/about#faq">{t("footer.faq")}</Link>
          <Link href="/about">{t("nav.about")}</Link>
        </div>
        {/* Trip updates are shared on WhatsApp, so say so up front instead of asking for an email (H2). */}
        <div>
          <h2>{t("footer.updates")}</h2>
          <p className="footer-note">{t("footer.updatesHow")}</p>
          <a
            className="btn footer-wa"
            href={whatsappLink(SITE.whatsappNumber, "Hi WILD! Please add me to your trip updates list.")}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle aria-hidden /> {t("footer.joinWa")}
          </a>
        </div>
      </footer>
      <RefundPolicyModal open={refundOpen} onClose={() => setRefundOpen(false)} />
    </>
  );
}
