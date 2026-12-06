import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { LANGUAGES } from "@/lib/currency";
import { callGemini, geminiConfigured } from "@/lib/gemini";
import { createServiceSupabase } from "@/lib/supabase/server";

/**
 * Machine translation for database content (trip names, places, dates,
 * descriptions, itineraries, gallery captions).
 *
 *   POST { lang: "UR", texts: ["Margalla Trail 5 Sunrise Ridge", …] }
 *   →    { translations: ["…", …], translated: true }
 *
 * Every result is stored in `content_translations`, so each sentence is
 * sent to Gemini only once per language. If Gemini or the cache is
 * unavailable, the original English comes back (the page never breaks).
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TEXTS = 60;
const MAX_LEN = 2000;
const memory = new Map<string, string>(); // per-instance cache on top of the DB

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

export async function POST(req: NextRequest) {
  let body: { lang?: string; texts?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const language = LANGUAGES.find((l) => l.code === body.lang);
  const texts = Array.isArray(body.texts) ? body.texts.filter((t): t is string => typeof t === "string").slice(0, MAX_TEXTS) : [];
  if (!language || !texts.length) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  if (language.code === "EN") return NextResponse.json({ translations: texts, translated: false });

  const clean = texts.map((t) => t.slice(0, MAX_LEN));
  const out: (string | null)[] = clean.map((t) => memory.get(`${language.code}|${t}`) ?? (t.trim() ? null : t));

  // 1) Database cache
  const db = createServiceSupabase();
  const missingIdx = out.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  if (db && missingIdx.length) {
    const hashes = [...new Set(missingIdx.map((i) => hash(clean[i])))];
    const { data, error } = await db.from("content_translations").select("source_hash, translated").eq("lang", language.code).in("source_hash", hashes);
    if (!error && data) {
      const byHash = new Map(data.map((r) => [r.source_hash, r.translated]));
      for (const i of missingIdx) {
        const hit = byHash.get(hash(clean[i]));
        if (hit) {
          out[i] = hit;
          memory.set(`${language.code}|${clean[i]}`, hit);
        }
      }
    }
  }

  // 2) Gemini for anything still missing
  let aiInfo = "";
  const todo = [...new Set(out.map((v, i) => (v === null ? clean[i] : null)).filter((t): t is string => t !== null))];
  if (todo.length && geminiConfigured()) {
    const t0 = Date.now();
    const result = await callGemini({
      systemInstruction: {
        parts: [
          {
            text: `You translate content for a hiking and tour company website in Pakistan into ${language.name} (language code ${language.code}).
Rules:
- Translate every string naturally for travellers. Keep the meaning, tone and length similar.
- Place and mountain names (e.g. Margalla, Hunza, Skardu, Nanga Parbat, Fairy Meadows, Galiyat) stay recognisable: write them in the target script if it isn't Latin, otherwise keep them.
- Keep numbers, times (6:30 AM), dates, "Rs", units (ft, m, km), separators like "·" and "–" and any "Day 1:" structure (translate the word "Day").
- Return ONLY a JSON array of strings, the same length and order as the input.`,
          },
        ],
      },
      contents: [{ role: "user", parts: [{ text: JSON.stringify(todo) }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: { type: "array", items: { type: "string" } },
      },
    }, 45_000, "translate"); // under maxDuration (60 s)

    aiInfo = result.ok ? `${result.model};${Date.now() - t0}ms` : `fail ${result.status};${Date.now() - t0}ms`;
    if (result.ok) {
      const raw = result.content.parts.map((p) => (typeof p.text === "string" ? p.text : "")).join("");
      let translated: unknown;
      try {
        translated = JSON.parse(raw);
      } catch {
        translated = null;
      }
      if (Array.isArray(translated) && translated.length === todo.length && translated.every((t) => typeof t === "string")) {
        const fresh = new Map(todo.map((src, i) => [src, (translated as string[])[i]]));
        out.forEach((v, i) => {
          if (v === null && fresh.has(clean[i])) out[i] = fresh.get(clean[i])!;
        });
        fresh.forEach((tr, src) => memory.set(`${language.code}|${src}`, tr));
        if (db) {
          await db
            .from("content_translations")
            .upsert([...fresh].map(([source, translatedText]) => ({ lang: language.code, source_hash: hash(source), source, translated: translatedText })), {
              onConflict: "lang,source_hash",
              ignoreDuplicates: true,
            });
        }
      }
    }
  }

  const translations = out.map((v, i) => v ?? texts[i]);
  return NextResponse.json({ translations, translated: out.every((v) => v !== null) }, { headers: aiInfo ? { "x-ai": aiInfo } : undefined });
}
