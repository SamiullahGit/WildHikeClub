/**
 * Shared Gemini (generateContent) client for server routes.
 * Model names change often, so we try the configured model first and fall
 * back through known names, remembering the first one that works.
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
/**
 * Model order per job. Fast "flash/lite" models with generous free quotas come
 * first: the newest model answered in ~40 s and ran out of free quota (429)
 * quickly, which is far too slow for a voice assistant or page translation.
 */
const MODELS = {
  chat: ["gemini-2.5-flash", "gemini-3.5-flash", "gemini-2.5-flash-lite", "gemini-3.6-flash"],
  translate: ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-3.5-flash", "gemini-3.6-flash"],
} as const;
export type GeminiJob = keyof typeof MODELS;
const workingModel: Partial<Record<GeminiJob, string>> = {};

type Part = Record<string, unknown>;
export type GeminiContent = { role: "user" | "model"; parts: Part[] };

export type GeminiResult =
  | { ok: true; content: GeminiContent; model: string }
  | { ok: false; status: number; error: string };

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Fast answers matter more than deep reasoning here (voice assistant,
 * translation), so ask each model family to keep "thinking" short.
 */
function thinkingFor(model: string): Record<string, unknown> | null {
  if (/^gemini-2.5-flash/.test(model)) return { thinkingBudget: 0 };
  if (/^gemini-[3-9]/.test(model)) return { thinkingLevel: "low" };
  return null;
}

function withThinking(payload: Record<string, unknown>, model: string, useThinking: boolean): Record<string, unknown> {
  const thinking = useThinking ? thinkingFor(model) : null;
  if (!thinking) return payload;
  const gen = (payload.generationConfig as Record<string, unknown> | undefined) ?? {};
  return { ...payload, generationConfig: { ...gen, thinkingConfig: thinking } };
}

/**
 * @param budgetMs total time allowed across all model attempts. Must stay under
 *   the route's maxDuration (Vercel kills the function at that limit).
 */
export async function callGemini(payload: Record<string, unknown>, budgetMs = 25_000, job: GeminiJob = "chat"): Promise<GeminiResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, status: 503, error: "GEMINI_API_KEY is not set." };

  const deadline = Date.now() + budgetMs;
  const models = [...new Set([process.env.GEMINI_MODEL, workingModel[job], ...MODELS[job]].filter(Boolean) as string[])];
  let lastError = "Gemini is unavailable right now.";

  for (const model of models) {
    let useThinking = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 1500) return { ok: false, status: 504, error: "Gemini took too long to answer." };
      try {
        const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify(withThinking(payload, model, useThinking)),
          signal: AbortSignal.timeout(remaining),
        });
        const json = (await res.json().catch(() => ({}))) as {
          candidates?: { content?: GeminiContent }[];
          error?: { message?: string };
        };
        if (!res.ok) {
          lastError = json.error?.message ?? `Gemini error ${res.status}`;
          // This model doesn't accept the thinking setting: retry it once without.
          if (res.status === 400 && useThinking && /thinking/i.test(lastError)) {
            useThinking = false;
            continue;
          }
          // Unknown model, or this model's quota is used up (each model has its own) → try the next one.
          if (res.status === 404 || res.status === 429 || res.status === 503 || /not found|not supported|unknown model|quota|overloaded/i.test(lastError)) {
            if (workingModel[job] === model) delete workingModel[job];
            break;
          }
          return { ok: false, status: res.status === 429 ? 429 : 502, error: lastError };
        }
        const content = json.candidates?.[0]?.content;
        if (!content?.parts?.length) return { ok: false, status: 502, error: "Gemini returned an empty answer." };
        workingModel[job] = model;
        return { ok: true, content: { role: "model", parts: content.parts }, model };
      } catch {
        // Timed out: the overall budget is spent, so don't start another model.
        return { ok: false, status: 504, error: "Gemini took too long to answer." };
      }
    }
  }
  return { ok: false, status: 502, error: lastError };
}
