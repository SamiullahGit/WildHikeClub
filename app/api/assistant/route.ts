import { NextResponse, type NextRequest } from "next/server";
import { TOOL_DECLARATIONS, buildSystemInstruction } from "@/lib/assistant";
import { CURRENCIES, LANGUAGES } from "@/lib/currency";
import { getPublishedTrips } from "@/lib/data";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * Proxy to Gemini (the API key stays on the server). The browser sends the
 * conversation in Gemini's `contents` format and executes any function calls
 * the model returns; this route only adds the system instructions + tools.
 */
export const runtime = "nodejs";
// Gemini calls can take a while; allow up to 60s on Vercel (Hobby plan maximum).
export const maxDuration = 60;

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
// Model names change often — try the configured one first, then fall back.
const FALLBACK_MODELS = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-2.5-flash"];
let workingModel: string | null = null;

// Very small per-IP rate limit (protects the API key from abuse).
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 5 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 60;
}

type Part = Record<string, unknown>;
type Content = { role: "user" | "model"; parts: Part[] };

export async function POST(req: NextRequest) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "The voice assistant isn't set up yet (missing GEMINI_API_KEY)." }, { status: 503 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return NextResponse.json({ error: "Too many requests — please wait a minute." }, { status: 429 });

  let body: { contents?: Content[]; lang?: string; path?: string; currency?: string; rate?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const contents = Array.isArray(body.contents) ? body.contents.slice(-40) : [];
  const valid = contents.length > 0 && contents.every((c) => (c.role === "user" || c.role === "model") && Array.isArray(c.parts));
  if (!valid || JSON.stringify(contents).length > 120_000) {
    return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });
  }

  const trips = await getPublishedTrips();
  const supabase = createServerSupabase();
  const signedIn = Boolean(supabase && (await supabase.auth.getUser()).data.user);
  const languageName = LANGUAGES.find((l) => l.code === body.lang)?.name ?? "English";
  const currency = CURRENCIES.find((c) => c.code === body.currency);
  const rate = Number(body.rate);
  const display = currency && currency.code !== "PKR" && Number.isFinite(rate) && rate > 0 ? { code: currency.code, name: currency.name, rate } : null;

  const payload = {
    systemInstruction: {
      parts: [
        {
          text: buildSystemInstruction({
            trips,
            languageName,
            path: String(body.path ?? "/").slice(0, 200),
            today: new Date().toISOString().slice(0, 10),
            signedIn,
            display,
          }),
        },
      ],
    },
    contents,
    tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 800 },
  };

  const models = [...new Set([workingModel, process.env.GEMINI_MODEL, ...FALLBACK_MODELS].filter(Boolean) as string[])];
  let lastError = "The assistant is unavailable right now.";

  for (const model of models) {
    try {
      const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        candidates?: { content?: Content; finishReason?: string }[];
        error?: { message?: string; status?: string };
      };

      if (!res.ok) {
        lastError = json.error?.message ?? `Gemini error ${res.status}`;
        // Unknown / unavailable model → try the next one. Anything else is a real error.
        if (res.status === 404 || /not found|not supported|unknown model/i.test(lastError)) continue;
        return NextResponse.json({ error: lastError }, { status: res.status === 429 ? 429 : 502 });
      }

      const content = json.candidates?.[0]?.content;
      if (!content?.parts?.length) {
        return NextResponse.json({ error: "I couldn't answer that. Please try saying it another way." }, { status: 502 });
      }
      workingModel = model;
      return NextResponse.json({ content: { role: "model", parts: content.parts }, model });
    } catch {
      lastError = "The assistant took too long to answer. Please try again.";
    }
  }
  return NextResponse.json({ error: lastError }, { status: 502 });
}
