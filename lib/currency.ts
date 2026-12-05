export type Currency = {
  code: string;
  name: string;
  symbol: string;
  /** Static fallback rate (1 PKR → `rate` units), snapshot of live rates on 2026-11-27. */
  rate: number;
  intl: boolean;
};

export type Language = { code: string; name: string };

export const LANGUAGES: Language[] = [
  { code: "EN", name: "English" },
  { code: "UR", name: "اردو" },
  { code: "AR", name: "العربية" },
  { code: "DE", name: "Deutsch" },
  { code: "ES", name: "Español" },
  { code: "FA", name: "فارسی" },
  { code: "FR", name: "Français" },
  { code: "ID", name: "Bahasa Indonesia" },
  { code: "IT", name: "Italiano" },
  { code: "JA", name: "日本語" },
  { code: "KO", name: "한국어" },
  { code: "MS", name: "Bahasa Melayu" },
  { code: "NL", name: "Nederlands" },
  { code: "PL", name: "Polski" },
  { code: "PT", name: "Português" },
  { code: "RU", name: "Русский" },
  { code: "SV", name: "Svenska" },
  { code: "TH", name: "ไทย" },
  { code: "TR", name: "Türkçe" },
  { code: "VI", name: "Tiếng Việt" },
  { code: "CN", name: "简体中文" },
  { code: "HK", name: "繁體中文" },
  { code: "TW", name: "繁體中文" },
];

export const CURRENCIES: Currency[] = [
  { code: "PKR", name: "Pakistani Rupee", symbol: "Rs ", rate: 1, intl: false },
  { code: "USD", name: "US Dollar", symbol: "$", rate: 0.00362, intl: true },
  { code: "AED", name: "Emirates Dirham", symbol: "AED ", rate: 0.0133, intl: true },
  { code: "EUR", name: "Euro", symbol: "€", rate: 0.0033, intl: true },
  { code: "GBP", name: "British Pound", symbol: "£", rate: 0.00276, intl: true },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR ", rate: 0.0136, intl: true },
  { code: "ARS", name: "Argentine Peso", symbol: "ARS ", rate: 5.8, intl: true },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", rate: 0.00546, intl: true },
  { code: "BDT", name: "Bangladeshi Taka", symbol: "৳", rate: 0.454, intl: true },
  { code: "BHD", name: "Bahraini Dinar", symbol: "BHD ", rate: 0.00136, intl: true },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", rate: 0.0206, intl: true },
  { code: "CAD", name: "Canadian Dollar", symbol: "C$", rate: 0.00516, intl: true },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF ", rate: 0.00302, intl: true },
  { code: "CNY", name: "Chinese Yuan", symbol: "¥", rate: 0.0241, intl: true },
  { code: "EGP", name: "Egyptian Pound", symbol: "EGP ", rate: 0.198, intl: true },
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", rate: 0.0284, intl: true },
  { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp ", rate: 66.3, intl: true },
  { code: "INR", name: "Indian Rupee", symbol: "₹", rate: 0.335, intl: true },
  { code: "JOD", name: "Jordanian Dinar", symbol: "JOD ", rate: 0.00257, intl: true },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", rate: 0.577, intl: true },
  { code: "KRW", name: "Korean Won", symbol: "₩", rate: 4.87, intl: true },
  { code: "KWD", name: "Kuwaiti Dinar", symbol: "KWD ", rate: 0.00113, intl: true },
  { code: "LKR", name: "Sri Lankan Rupee", symbol: "LKR ", rate: 1.2, intl: true },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "RM ", rate: 0.0149, intl: true },
  { code: "OMR", name: "Omani Rial", symbol: "OMR ", rate: 0.00139, intl: true },
  { code: "QAR", name: "Qatari Riyal", symbol: "QAR ", rate: 0.0132, intl: true },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", rate: 0.00467, intl: true },
  { code: "TRY", name: "Turkish Lira", symbol: "₺", rate: 0.184, intl: true },
];

export const SUPPORTED_CURRENCY_CODES = CURRENCIES.map((c) => c.code);

export const FALLBACK_RATES: Record<string, number> = Object.fromEntries(
  CURRENCIES.map((c) => [c.code, c.rate]),
);

export function getCurrency(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function convertFromPkr(pkr: number, code: string, rates: Record<string, number>): number {
  if (code === "PKR") return pkr;
  const rate = rates[code] ?? FALLBACK_RATES[code] ?? 1;
  return pkr * rate;
}

/** Matches the reference: whole units, minimum 1, symbol prefix. */
export function formatMoney(amount: number, code: string): string {
  const c = getCurrency(code);
  if (c.code === "PKR") return `Rs ${Math.round(amount).toLocaleString("en-US")}`;
  return `${c.symbol}${Math.max(1, Math.round(amount)).toLocaleString("en-US")}`;
}

export function formatPkr(amount: number): string {
  return formatMoney(amount, "PKR");
}
