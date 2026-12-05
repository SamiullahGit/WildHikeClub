"use client";

import { useLocale } from "./LocaleProvider";

/** `<b>Rs 24,500</b> <s>Rs 28,000</s>` in the visitor's selected currency. */
export function Price({ pkr, oldPkr }: { pkr: number; oldPkr?: number | null }) {
  const { price } = useLocale();
  return (
    <>
      <b dir="ltr">{price(pkr)}</b>
      {oldPkr && oldPkr > pkr ? <s dir="ltr">{price(oldPkr)}</s> : null}
    </>
  );
}

/** The "Upcoming" section's description, with the selected currency code filled in. */
export function CurrencyCode() {
  const { currency, t } = useLocale();
  return <>{t("home.upcomingDesc", { currency })}</>;
}
