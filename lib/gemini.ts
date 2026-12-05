/**
 * Shared Gemini (generateContent) client for server routes.
 * Model names change often, so we try the configured model first and fall
 * back through known names, remembering the first one that works.
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const FALLBACK_MODELS = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-2.5-flash"];
let workingModel: string | null = null;

type Part = Record<string, unknown>;
export type GeminiContent = { role: "user" | "model"; parts: Part[] };

export type GeminiResult =
  | { ok: true; content: GeminiContent; model: string }
  | { ok: false; status: number; error: string };

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export async function callGemini(payload: Record<string, unknown>, timeoutMs = 30_000): Promise<GeminiResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, status: 503, error: "GEMINI_API_KEY is not set." };

  const models = [...new Set([workingModel, process.env.GEMINI_MODEL, ...FALLBACK_MODELS].filter(Boolean) as string[])];
  let lastError = "Gemini is unavailable right now.";

  for (const model of models) {
    try {
      const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const json = (await res.json().catch(() => ({}))) as {
        candidates?: { content?: GeminiContent }[];
        error?: { message?: string };
      };
      if (!res.ok) {
        lastError = json.error?.message ?? `Gemini error ${res.status}`;
        // Unknown / unavailable model → try the next one. Anything else is a real error.
        if (res.status === 404 || /not found|not supported|unknown model/i.test(lastError)) continue;
        return { ok: false, status: res.status === 429 ? 429 : 502, error: lastError };
      }
      const content = json.candidates?.[0]?.content;
      if (!content?.parts?.length) return { ok: false, status: 502, error: "Gemini returned an empty answer." };
      workingModel = model;
      return { ok: true, content: { role: "model", parts: content.parts }, model };
    } catch {
      lastError = "Gemini took too long to answer.";
    }
  }
  return { ok: false, status: 502, error: lastError };
}
