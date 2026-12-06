/**
 * Shared Gemini (generateContent) client for server routes.
 * Model names change often, so we try the configured model first and fall
 * back through known names, remembering the first one that works.
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
/**
 * Google retires model names regularly (the 2.5 models now return 404), so
 * instead of hard-coding them we ask the API which models this key can use
 * and prefer the fast "flash-lite" ones: the bigger flash models took 20–45 s
 * and ran out of free quota (429) quickly — too slow for a voice assistant or
 * for translating a page.
 */
export type GeminiJob = "chat" | "translate";
const STATIC_FALLBACK = ["gemini-3.6-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash"];
const workingModel: Partial<Record<GeminiJob, string>> = {};
let discovered: { at: number; models: string[] } | null = null;

/** Newest version first; "lite" before full flash; stable before preview. */
function rank(name: string): number[] {
  const version = Number(/gemini-(\d+(?:\.\d+)?)/.exec(name)?.[1] ?? 0);
  return [name.includes("lite") ? 0 : 1, /preview|exp/.test(name) ? 1 : 0, -version];
}

async function availableModels(key: string): Promise<string[]> {
  if (discovered && Date.now() - discovered.at < 6 * 60 * 60_000) return discovered.models;
  try {
    const res = await fetch(`${ENDPOINT}?pageSize=200`, { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(4000) });
    const json = (await res.json()) as { models?: { name?: string; supportedGenerationMethods?: string[] }[] };
    const models = (json.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => String(m.name).replace(/^models\//, ""))
      .filter((n) => /^gemini-[\d.]+-flash/.test(n) && !/image|tts|audio|live|embed|computer|robotics|native/.test(n))
      .sort((x, y) => {
        const [a, b] = [rank(x), rank(y)];
        return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
      });
    if (models.length) {
      discovered = { at: Date.now(), models };
      return models;
    }
  } catch {
    /* fall back to the static list */
  }
  return STATIC_FALLBACK;
}

type Part = Record<string, unknown>;
export type GeminiContent = { role: "user" | "model"; parts: Part[] };

export type GeminiResult =
  | { ok: true; content: GeminiContent; model: string; trace: string }
  | { ok: false; status: number; error: string; trace: string };

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Fast answers matter more than deep reasoning here (voice assistant,
 * translation), so ask each model family to keep "thinking" short.
 */
function thinkingFor(model: string): Record<string, unknown> | null {
  if (/^gemini-2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  if (/^gemini-[3-9]/.test(model)) return { thinkingLevel: "minimal" };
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
  if (!key) return { ok: false, status: 503, error: "GEMINI_API_KEY is not set.", trace: "" };

  const deadline = Date.now() + budgetMs;
  const models = [...new Set([process.env.GEMINI_MODEL, workingModel[job], ...(await availableModels(key))].filter(Boolean) as string[])].slice(0, 5);
  let lastError = "Gemini is unavailable right now.";
  const trace: string[] = []; // e.g. "gemini-2.5-flash:404" — sent in the x-ai header for diagnosis

  for (const model of models) {
    let useThinking = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 1500) return { ok: false, status: 504, error: "Gemini took too long to answer.", trace: trace.join(",") };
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
          trace.push(`${model}:${res.status}`);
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
          return { ok: false, status: res.status === 429 ? 429 : 502, error: lastError, trace: trace.join(",") };
        }
        const content = json.candidates?.[0]?.content;
        if (!content?.parts?.length) return { ok: false, status: 502, error: "Gemini returned an empty answer.", trace: trace.join(",") };
        workingModel[job] = model;
        trace.push(`${model}:ok`);
        return { ok: true, content: { role: "model", parts: content.parts }, model, trace: trace.join(",") };
      } catch {
        // Timed out: the overall budget is spent, so don't start another model.
        trace.push(`${model}:timeout`);
        return { ok: false, status: 504, error: "Gemini took too long to answer.", trace: trace.join(",") };
      }
    }
  }
  return { ok: false, status: 502, error: lastError, trace: trace.join(",") };
}
