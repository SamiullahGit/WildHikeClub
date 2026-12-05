import en, { type Dict, type DictKey } from "./en";

export type { Dict, DictKey };
export { en };

/** Languages written right-to-left. */
export const RTL_LANGS = new Set(["UR", "AR", "FA"]);

/** Picker code → BCP-47 tag for <html lang>. */
export const HTML_LANG: Record<string, string> = { CN: "zh-CN", HK: "zh-HK", TW: "zh-TW" };

type Loader = () => Promise<{ default: Dict }>;

/** Each language is its own chunk, loaded only when selected. */
export const LOADERS: Record<string, Loader> = {
  UR: () => import("./locales/ur"),
  AR: () => import("./locales/ar"),
  DE: () => import("./locales/de"),
  ES: () => import("./locales/es"),
  FA: () => import("./locales/fa"),
  FR: () => import("./locales/fr"),
  ID: () => import("./locales/id"),
  IT: () => import("./locales/it"),
  JA: () => import("./locales/ja"),
  KO: () => import("./locales/ko"),
  MS: () => import("./locales/ms"),
  NL: () => import("./locales/nl"),
  PL: () => import("./locales/pl"),
  PT: () => import("./locales/pt"),
  RU: () => import("./locales/ru"),
  SV: () => import("./locales/sv"),
  TH: () => import("./locales/th"),
  TR: () => import("./locales/tr"),
  VI: () => import("./locales/vi"),
  CN: () => import("./locales/zh-CN"),
  HK: () => import("./locales/zh-TW"),
  TW: () => import("./locales/zh-TW"),
};

export type TVars = Record<string, string | number>;

export function translate(dict: Dict, key: DictKey, vars?: TVars): string {
  const s = dict[key] ?? en[key] ?? key;
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
