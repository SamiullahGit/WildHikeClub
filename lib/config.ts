/**
 * Shows the Gallery in the menu, footer and voice assistant.
 * Set to false to hide those links; the /gallery pages and photos stay either way.
 */
export const SHOW_GALLERY = true;

/** The club's official WhatsApp number (same as SITE.contact.phone). */
const OFFICIAL_WHATSAPP = "923135224679";

/**
 * One setting for every WhatsApp link. An old placeholder (923000000000)
 * left in a hosting environment variable is ignored, so help links can
 * never point at a dummy number again.
 */
function whatsappFromEnv(): string {
  const env = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  return env.length >= 10 && !/^(0|92)?30{8,}$/.test(env) ? env : OFFICIAL_WHATSAPP;
}

export const SITE = {
  name: "WILD Hike Club",
  cities: "Islamabad · Lahore · Faisalabad",
  instagram: "https://instagram.com/wildhikeclub",
  /** Public contact details shown on the About page */
  contact: {
    phone: "+92 313 5224679",
    email: "imranyasinkhokhar31@gmail.com",
    location: "NUST, H-12, Islamabad, Pakistan",
  },
  whatsappNumber: whatsappFromEnv(),
};

export const PAYMENT = {
  accountTitle: process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_TITLE || "WILD Hike Club",
  iban: process.env.NEXT_PUBLIC_PAYMENT_IBAN || "PK00WILD0000123456789",
  raastId: process.env.NEXT_PUBLIC_PAYMENT_RAAST_ID || "03000000000",
  policy: "50% advance to confirm your seat. Refund if you cancel: 5+ days before departure, full refund; 2–4 days, 75%; 1 day, 50%; no online cancellation on the day.",
};

export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const PROOF_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];

export function whatsappLink(phone: string, text: string): string {
  let digits = phone.replace(/\D/g, "");
  // Normalise local Pakistani numbers (0300…) to international (92300…)
  if (digits.startsWith("0")) digits = "92" + digits.slice(1);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
