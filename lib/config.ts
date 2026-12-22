/**
 * Gallery is temporarily hidden from the menu, footer and voice assistant.
 * The pages (/gallery) and photos are kept: set this back to true to show it again.
 */
export const SHOW_GALLERY = false;

export const SITE = {
  name: "WILD Hike Club",
  cities: "Islamabad · Lahore · Faisalabad",
  instagram: "https://instagram.com/wildhikeclub",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "923000000000",
};

export const PAYMENT = {
  accountTitle: process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_TITLE || "WILD Hike Club",
  iban: process.env.NEXT_PUBLIC_PAYMENT_IBAN || "PK00WILD0000123456789",
  raastId: process.env.NEXT_PUBLIC_PAYMENT_RAAST_ID || "03000000000",
  policy: "50% advance to confirm seat; 100% refund if canceled 7+ days prior.",
};

export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const PROOF_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];

export function whatsappLink(phone: string, text: string): string {
  let digits = phone.replace(/\D/g, "");
  // Normalise local Pakistani numbers (0300…) to international (92300…)
  if (digits.startsWith("0")) digits = "92" + digits.slice(1);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
