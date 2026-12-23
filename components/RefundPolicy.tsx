"use client";

import { CANCEL_TIERS, type CancelTierId } from "@/lib/cancellation";
import type { DictKey } from "@/lib/i18n";
import { Dialog } from "./Dialog";
import { useLocale } from "./LocaleProvider";

const TIER_LABEL: Record<CancelTierId, { when: DictKey; out: DictKey }> = {
  full: { when: "dash.tier5", out: "dash.tierFull" },
  "75": { when: "dash.tier2", out: "dash.tier75" },
  "50": { when: "dash.tier1", out: "dash.tier50" },
  none: { when: "dash.tier0", out: "dash.tierNone" },
};

export function tierOutcome(id: CancelTierId): DictKey {
  return TIER_LABEL[id].out;
}

/** The four refund tiers as a two-column list; `current` highlights the one that applies now. */
export function RefundTiers({ current }: { current?: CancelTierId }) {
  const { t } = useLocale();
  return (
    <ul className="refund-tiers">
      {CANCEL_TIERS.map((row) => (
        <li key={row.id} className={`tier-${row.id}`} aria-current={row.id === current ? "true" : undefined}>
          <span>{t(TIER_LABEL[row.id].when)}</span>
          <span className="tier-out">{t(TIER_LABEL[row.id].out)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Footer "Refund policy" popup: the same tiers members see when they cancel (H4, H10). */
export function RefundPolicyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLocale();
  return (
    <Dialog open={open} onClose={onClose} className="dg" labelledBy="refundTitle">
      <div className="dl refund-policy">
        <h2 id="refundTitle">{t("footer.refunds")}</h2>
        <p>{t("refund.intro")}</p>
        <RefundTiers />
        <p className="meta">{t("refund.note")}</p>
        <div className="acts">
          <button type="button" className="btn" onClick={onClose} autoFocus>
            {t("common.gotIt")}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
