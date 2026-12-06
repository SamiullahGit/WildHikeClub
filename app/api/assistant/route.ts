import { NextResponse, type NextRequest } from "next/server";
import { TOOL_DECLARATIONS, buildSystemInstruction } from "@/lib/assistant";
import { CURRENCIES, LANGUAGES } from "@/lib/currency";
import { getPublishedTrips } from "@/lib/data";
import { callGemini, geminiConfigured, type GeminiContent } from "@/lib/gemini";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * Proxy to Gemini (the API key stays on the server). The browser sends the
 * conversation in Gemini's `contents` format and executes any function calls
 * the model returns; this route only adds the system instructions + tools.
 */
export const runtime = "nodejs";
// Gemini calls can take a while; allow up to 60s on Vercel (Hobby plan maximum).
export const maxDuration = 60;


// Very small per-IP rate limit (protects the API key from abuse).
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 5 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 60;
}

type Content = GeminiContent;

export async function POST(req: NextRequest) {
  if (!geminiConfigured()) {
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

  const t0 = Date.now();
  const result = await callGemini(payload, 50_000, "chat"); // under maxDuration (60 s)
  const aiInfo = { "x-ai": `${result.ok ? result.model : `fail ${result.status}`};${Date.now() - t0}ms` };
  if (!result.ok) {
    const message = result.status === 502 && /empty/i.test(result.error) ? "I couldn't answer that. Please try saying it another way." : result.error;
    return NextResponse.json({ error: message }, { status: result.status, headers: aiInfo });
  }
  return NextResponse.json({ content: result.content, model: result.model }, { headers: aiInfo });
}
