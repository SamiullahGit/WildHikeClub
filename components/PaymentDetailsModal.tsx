"use client";

import { PAYMENT } from "@/lib/config";
import { Dialog } from "./Dialog";
import { useLocale } from "./LocaleProvider";

export function PaymentDetailsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLocale();
  return (
    <Dialog open={open} onClose={onClose} className="dg" labelledBy="payTitle">
      <div className="dl" style={{ paddingTop: 26 }}>
        <h3 id="payTitle">{t("pay.title")}</h3>
        <p className="meta">
          <strong>{t("pay.accountTitle")}</strong> {PAYMENT.accountTitle}
          <br />
          <strong>IBAN:</strong> <span dir="ltr">{PAYMENT.iban}</span>
          <br />
          <strong>Raast ID:</strong> <span dir="ltr">{PAYMENT.raastId}</span>
          <br />
          <strong>{t("pay.policy")}</strong> {t("pay.policyText")}
        </p>
        <div className="acts">
          <button type="button" className="btn" onClick={onClose}>
            {t("common.gotIt")}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
