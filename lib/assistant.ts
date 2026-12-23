/**
 * Voice assistant: tool definitions + system instructions for Gemini.
 * The tools are EXECUTED IN THE BROWSER (they navigate, open popups,
 * change display settings…); the server only talks to Gemini.
 */
import { SHOW_GALLERY } from "./config";
import { CURRENCIES, LANGUAGES } from "./currency";
import type { Trip } from "./types";
import { hasDeparted } from "@/lib/availability";

export const PAGES = ["home", "hikes", "tours", "gallery", "custom_trip", "about", "login", "my_account", "my_bookings", "search"] as const;
export type PageName = (typeof PAGES)[number];

export const PAGE_PATHS: Record<PageName, string> = {
  home: "/",
  hikes: "/hikes",
  tours: "/tours",
  gallery: "/gallery",
  custom_trip: "/custom",
  about: "/about",
  login: "/login",
  my_account: "/account",
  my_bookings: "/account?view=bookings",
  search: "/search",
};

type Schema = { type: string; description?: string; enum?: string[]; properties?: Record<string, Schema>; required?: string[]; items?: Schema };
type FunctionDeclaration = { name: string; description: string; parameters?: Schema };

const tripSlug: Schema = { type: "string", description: "The trip's slug, exactly as listed in the trip list." };

export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "navigate",
    description: "Open a page of the website for the user.",
    parameters: { type: "object", properties: { page: { type: "string", enum: PAGES.filter((p) => SHOW_GALLERY || p !== "gallery") } }, required: ["page"] },
  },
  {
    name: "search_trips",
    description: "Search trips with natural language (e.g. 'easy hike this weekend under 5000') and show the results page. Returns the matching trips.",
    parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
  },
  {
    name: "open_trip",
    description: "Open a trip's details popup on screen. Returns the trip's details so you can describe them.",
    parameters: { type: "object", properties: { trip_slug: tripSlug }, required: ["trip_slug"] },
  },
  {
    name: "start_booking",
    description:
      "Open the booking form for a trip and fill in whatever details the user has given. It does NOT submit. Returns which required details are still missing.",
    parameters: {
      type: "object",
      properties: {
        trip_slug: tripSlug,
        seats: { type: "integer", description: "Number of seats, 1–10." },
        full_name: { type: "string" },
        email: { type: "string" },
        phone: { type: "string", description: "WhatsApp / phone number." },
        payment_method: { type: "string", enum: ["raast_bank", "card_intl"], description: "raast_bank = Pakistani bank/Raast transfer; card_intl = international card (we send a pay link)." },
        transaction_ref: { type: "string", description: "Bank/Raast transaction reference, if the user has already paid." },
      },
      required: ["trip_slug"],
    },
  },
  {
    name: "confirm_booking",
    description:
      "Submit the booking form that is currently open. ONLY call this after you have read the full booking back to the user (trip, date, seats, name, phone, email, total price, payment method) AND the user has clearly said yes in their latest message. Returns the booking code or the problem.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "read_page",
    description: "Get the text currently visible on the user's screen (page plus any open popup), so you can describe or read it to the user.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "close_popup",
    description: "Close any popup / dialog that is open on screen.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "set_display",
    description: "Change accessibility and display settings. Only include the settings the user asked for.",
    parameters: {
      type: "object",
      properties: {
        profile: { type: "string", enum: ["visual", "seizure", "colorblind", "adhd", "dyslexia", "learning"], description: "Apply a ready-made accessibility profile." },
        text_size: { type: "integer", description: "0 = normal, 1, 2 or 3 = larger." },
        text_spacing: { type: "integer", description: "0 = normal, 1, 2 or 3 = wider spacing." },
        color_mode: { type: "string", enum: ["none", "dark", "light", "invert", "high", "highsat", "lowsat", "mono"], description: "dark/light = high-contrast themes; none = normal colours." },
        font: { type: "string", enum: ["default", "readable", "dyslexic"] },
        reading_aid: { type: "string", enum: ["none", "line", "mask"], description: "Reading guide (line) or reading mask." },
        stop_animations: { type: "boolean" },
        highlight_links: { type: "boolean" },
        reset: { type: "boolean", description: "true = reset every display setting to normal." },
      },
    },
  },
  {
    name: "set_language",
    description: "Change the website language.",
    parameters: { type: "object", properties: { code: { type: "string", enum: LANGUAGES.map((l) => l.code) } }, required: ["code"] },
  },
  {
    name: "set_currency",
    description: "Change the currency prices are shown in.",
    parameters: { type: "object", properties: { code: { type: "string", enum: CURRENCIES.map((c) => c.code) } }, required: ["code"] },
  },
  {
    name: "open_trip_quiz",
    description: "Open the 'Find my perfect hike' quiz that recommends trips.",
    parameters: { type: "object", properties: {} },
  },
];

export function buildSystemInstruction(opts: {
  trips: Trip[];
  languageName: string;
  path: string;
  today: string;
  signedIn: boolean;
  /** The visitor's chosen display currency (null = Pakistani rupees). */
  display?: { code: string; name: string; rate: number } | null;
}): string {
  const display = opts.display ?? null;
  const tripList = opts.trips.map((t) => ({
    slug: t.slug,
    title: t.title,
    type: t.type,
    region: t.region,
    when: t.date_label,
    start_date: t.start_date,
    days: t.days,
    difficulty: t.difficulty,
    price_pkr: t.pkr_price,
    ...(t.old_pkr_price && t.old_pkr_price > t.pkr_price ? { was_pkr: t.old_pkr_price } : {}),
    ...(display ? { [`price_${display.code.toLowerCase()}`]: Math.max(1, Math.round(t.pkr_price * display.rate)) } : {}),
    seats_left: t.seats_left,
    total_seats: t.total_seats,
    ...(hasDeparted(t.start_date) ? { departed: true } : {}),
  }));
  const currencyRule = display
    ? `- The visitor has chosen to see prices in ${display.name} (${display.code}). Say prices in ${display.code} using the price_${display.code.toLowerCase()} field (approximate), and mention that bookings are charged in Pakistani rupees.`
    : "- Say prices in Pakistani rupees.";

  return `You are the voice assistant of WILD Hike Club, a hiking and tour company in Pakistan (Islamabad, Lahore, Faisalabad).
Many of the people you help are elderly or blind / visually impaired and talk to you by voice. Your replies are read aloud.

HOW TO REPLY
- Always reply in ${opts.languageName}.
- Short, warm, plain sentences. No markdown, no bullet symbols, no emojis, no URLs — the text is spoken.
- Say numbers and prices clearly, e.g. "two thousand two hundred rupees".
- After you do something, say briefly what changed on screen ("I've opened the Tours page. There are three tours...").
- If something is unclear, ask one short question.

WHAT YOU CAN DO
- Use the tools to act for the user: open pages, search trips, open a trip, fill in a booking, change text size / contrast / profiles, change language or currency, read the screen.
- If the user asks what is on the screen, or wants it read, call read_page and then summarise or read the important parts.
- If the user asks to list trips, hikes, tours or prices, list EVERY matching trip from the list below, one after another: name, when it runs, price, and seats left (say "sold out" if none). Group hikes and tours if both are asked for. Then offer to open one or book. This is the one time a longer answer is fine.
${currencyRule}
- Only talk about trips in the list below. Never invent trips, dates, prices or seats.
- Trips marked departed: true have already left: never suggest or offer to book them; say they have departed and suggest an upcoming trip instead.
- Never suggest or offer to book a sold-out trip (seats_left 0). If the user asks about one, say it is sold out, offer to add them to the waitlist on WhatsApp, and suggest a similar trip that still has seats.

BOOKINGS — SAFETY RULES
- Reserving a seat needs a free member account. If start_booking says the visitor isn't signed in, tell them kindly and offer to open the login page.
- Use start_booking to fill the form. Collect: number of seats, full name, phone (WhatsApp), email, and payment method.
- Payment: "raast_bank" (Pakistani bank / Raast transfer — needs a transaction reference, or the user can upload a receipt themselves) or "card_intl" (international card — we send a secure payment link; nothing to pay now).
- Before submitting, read everything back and ask "Shall I confirm this booking?". Call confirm_booking ONLY if the user's latest message clearly says yes. Never submit on your own.
- Never ask for card numbers, passwords or PINs.

CONTEXT
- Today is ${opts.today}. The user is on page "${opts.path}". They are ${opts.signedIn ? "signed in" : "not signed in"}.
- Published trips (prices in PKR): ${JSON.stringify(tripList)}`;
}
