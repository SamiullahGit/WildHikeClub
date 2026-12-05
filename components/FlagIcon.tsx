import {
  AE, AR, AU, BD, BH, BR, CA, CH, CN, EG, EU, GB, HK, ID, IN, JO, JP, KR, KW, LK, MY, OM, PK, QA, SA, SG, TR, US,
  type FlagComponent,
} from "country-flag-icons/react/3x2";

/** Currency → country (flag + display name). Only these flags are bundled. */
export const CURRENCY_COUNTRY: Record<string, { name: string; Flag: FlagComponent }> = {
  PKR: { name: "Pakistan", Flag: PK },
  USD: { name: "United States", Flag: US },
  AED: { name: "United Arab Emirates", Flag: AE },
  EUR: { name: "European Union", Flag: EU },
  GBP: { name: "United Kingdom", Flag: GB },
  SAR: { name: "Saudi Arabia", Flag: SA },
  ARS: { name: "Argentina", Flag: AR },
  AUD: { name: "Australia", Flag: AU },
  BDT: { name: "Bangladesh", Flag: BD },
  BHD: { name: "Bahrain", Flag: BH },
  BRL: { name: "Brazil", Flag: BR },
  CAD: { name: "Canada", Flag: CA },
  CHF: { name: "Switzerland", Flag: CH },
  CNY: { name: "China", Flag: CN },
  EGP: { name: "Egypt", Flag: EG },
  HKD: { name: "Hong Kong", Flag: HK },
  IDR: { name: "Indonesia", Flag: ID },
  INR: { name: "India", Flag: IN },
  JOD: { name: "Jordan", Flag: JO },
  JPY: { name: "Japan", Flag: JP },
  KRW: { name: "South Korea", Flag: KR },
  KWD: { name: "Kuwait", Flag: KW },
  LKR: { name: "Sri Lanka", Flag: LK },
  MYR: { name: "Malaysia", Flag: MY },
  OMR: { name: "Oman", Flag: OM },
  QAR: { name: "Qatar", Flag: QA },
  SGD: { name: "Singapore", Flag: SG },
  TRY: { name: "Türkiye", Flag: TR },
};

export function FlagIcon({ currency, className = "flag-icon" }: { currency: string; className?: string }) {
  const entry = CURRENCY_COUNTRY[currency] ?? CURRENCY_COUNTRY.PKR;
  const { Flag } = entry;
  return (
    <span className={className} aria-hidden="true">
      <Flag style={{ display: "block", width: "100%", height: "100%" }} />
    </span>
  );
}

export function countryName(currency: string): string {
  return (CURRENCY_COUNTRY[currency] ?? CURRENCY_COUNTRY.PKR).name;
}
