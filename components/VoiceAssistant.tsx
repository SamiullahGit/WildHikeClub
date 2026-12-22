"use client";

import { AlertCircle, Check, Mic, RotateCcw, Send, Square, Volume2, VolumeX, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { PAGE_PATHS, type PageName } from "@/lib/assistant";
import { getBrowserClient } from "@/lib/supabase/client";
import type { DictKey } from "@/lib/i18n";
import { parseQuery, runSearch } from "@/lib/smart-search";
import type { PaymentMethod, Trip } from "@/lib/types";
import { useDisplayPrefs, type ColorMode, type DisplayPrefs, type Level, type ProfileId } from "./DisplayPrefs";
import { useLocale } from "./LocaleProvider";
import { BOOKING_EVENTS } from "./TripDetailModal";
import { useOpenTrip } from "./TripModalProvider";
import { useOpenQuiz } from "./TripQuiz";

/* =====================================================================
   Voice assistant for elderly and blind visitors.
   Speak (or type) → Gemini decides what to do → the tools below run IN
   THE BROWSER (open pages, search, open trips, fill bookings, change
   display settings, read the screen) → the reply is shown AND spoken.
   ===================================================================== */

type FunctionCall = { id?: string; name: string; args?: Record<string, unknown> };
type Part = { text?: string; thought?: boolean; functionCall?: FunctionCall; [k: string]: unknown };
type Content = { role: "user" | "model"; parts: Part[] };
type Msg = { id: number; kind: "user" | "assistant" | "action" | "error"; text: string };
type Status = "idle" | "listening" | "thinking" | "speaking";

/** Site language → speech-recognition / text-to-speech locale. */
const SPEECH_LANG: Record<string, string> = {
  EN: "en-US", UR: "ur-PK", AR: "ar-SA", DE: "de-DE", ES: "es-ES", FA: "fa-IR", FR: "fr-FR", ID: "id-ID", IT: "it-IT",
  JA: "ja-JP", KO: "ko-KR", MS: "ms-MY", NL: "nl-NL", PL: "pl-PL", PT: "pt-PT", RU: "ru-RU", SV: "sv-SE", TH: "th-TH",
  TR: "tr-TR", VI: "vi-VN", CN: "zh-CN", HK: "zh-HK", TW: "zh-TW",
};

const PAGE_LABEL: Record<PageName, DictKey> = {
  home: "nav.home", hikes: "nav.hikes", tours: "nav.tours", gallery: "nav.gallery", custom_trip: "footer.customTrip",
  about: "nav.about", login: "nav.login", my_account: "nav.dashboard", my_bookings: "nav.myBookings", search: "search.title",
};

// Minimal Web Speech API typings (not in every TypeScript DOM lib).
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function VoiceAssistant({ trips }: { trips: Trip[] }) {
  const { t, lang, setLang, setCurrency, rates, currency } = useLocale();
  const { prefs, setPref, applyProfile, reset } = useDisplayPrefs();
  const openTrip = useOpenTrip();
  const openQuiz = useOpenQuiz();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [interim, setInterim] = useState("");
  const [draft, setDraft] = useState("");
  const [readAloud, setReadAloud] = useState(true);
  // Extended button at the top of the page; shrinks to a round mic button once the user scrolls.
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 120);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Keep the button out of the way of forms: small on form pages, and while the visitor types
  // (hidden while typing on phones, where it would cover the fields and the keyboard is open).
  const pathname = usePathname();
  const formPage = /^\/(login|custom|account)(\/|$)/.test(pathname);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && !el.closest(".va-panel") && (el.matches("input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select") || el.isContentEditable);
    const onIn = (e: FocusEvent) => setTyping(isField(e.target));
    const onOut = () => setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);

  const contentsRef = useRef<Content[]>([]);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceModeRef = useRef(false); // last message was spoken → listen again after replying
  const openRef = useRef(open);
  const micRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLOListElement>(null);
  const nextId = useRef(1);
  openRef.current = open;

  const addMsg = useCallback((kind: Msg["kind"], text: string) => {
    setMessages((m) => [...m, { id: nextId.current++, kind, text }]);
  }, []);

  useEffect(() => {
    logRef.current?.lastElementChild?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, interim]);

  /* ---------- speaking ---------- */
  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  const startListeningRef = useRef<() => void>(() => undefined);

  const speak = useCallback(
    (text: string) => {
      const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
      if (!readAloud || !synth || !text) {
        setStatus("idle");
        if (voiceModeRef.current && openRef.current) startListeningRef.current();
        return;
      }
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = SPEECH_LANG[lang] ?? "en-US";
      const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(u.lang.slice(0, 2).toLowerCase()));
      if (voice) u.voice = voice;
      u.rate = 0.95;
      u.onend = () => {
        setStatus("idle");
        // Hands-free conversation: if the user spoke, listen again.
        if (voiceModeRef.current && openRef.current) startListeningRef.current();
      };
      u.onerror = () => setStatus("idle");
      setStatus("speaking");
      synth.speak(u);
    },
    [readAloud, lang],
  );

  /* ---------- tools (run in the browser) ---------- */
  const findTrip = useCallback(
    (slug: unknown): Trip | undefined => {
      const s = String(slug ?? "").toLowerCase().trim();
      return trips.find((tr) => tr.slug === s) ?? trips.find((tr) => tr.title.toLowerCase().includes(s) || s.includes(tr.slug));
    },
    [trips],
  );

  const tripFacts = (tr: Trip) => ({
    slug: tr.slug,
    title: tr.title,
    type: tr.type,
    region: tr.region,
    when: tr.date_label,
    days: tr.days,
    difficulty: tr.difficulty,
    price_pkr: tr.pkr_price,
    original_price_pkr: tr.old_pkr_price,
    seats_left: tr.seats_left,
    total_seats: tr.total_seats,
    summary: tr.summary,
    itinerary: tr.itinerary,
    included: tr.includes,
  });

  const runTool = useCallback(
    async (name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
      switch (name) {
        case "navigate": {
          const page = args.page as PageName;
          if (!PAGE_PATHS[page]) return { error: "Unknown page" };
          router.push(PAGE_PATHS[page]);
          addMsg("action", t("va.a.navigate", { page: t(PAGE_LABEL[page]) }));
          await wait(700);
          return { ok: true, page };
        }
        case "search_trips": {
          const q = String(args.query ?? "");
          const parsed = parseQuery(q, "PKR");
          const toPkr = (amount: number, cur: string) => (cur === "PKR" ? amount : amount / (rates[cur] || 1));
          const { trips: found } = runSearch(trips, parsed, toPkr);
          router.push(`/search?q=${encodeURIComponent(q)}`);
          addMsg("action", t("va.a.search", { q }));
          await wait(700);
          return { count: found.length, trips: found.map(tripFacts) };
        }
        case "open_trip": {
          const tr = findTrip(args.trip_slug);
          if (!tr) return { error: "Trip not found" };
          openTrip(tr);
          addMsg("action", t("va.a.open", { trip: tr.title }));
          return tripFacts(tr);
        }
        case "start_booking": {
          const tr = findTrip(args.trip_slug);
          if (!tr) return { error: "Trip not found" };
          if (tr.seats_left <= 0) return { error: "This trip is sold out." };
          const signedIn = Boolean((await getBrowserClient()?.auth.getUser())?.data.user);
          if (!signedIn) {
            return {
              error:
                "Reserving a seat needs a free member account and the visitor is not signed in. Explain this kindly and offer to open the login page (navigate to 'login'); after signing up they come back to the trip.",
            };
          }
          const seats = Math.min(Math.max(1, Number(args.seats) || 1), Math.min(tr.seats_left, 10));
          const method = (args.payment_method as PaymentMethod) || undefined;
          const prefill = {
            name: args.full_name ? String(args.full_name) : undefined,
            email: args.email ? String(args.email) : undefined,
            phone: args.phone ? String(args.phone) : undefined,
            seats,
            method,
            txRef: args.transaction_ref ? String(args.transaction_ref) : undefined,
          };
          openTrip(tr, { book: true, prefill });
          addMsg("action", t("va.a.book"));
          const missing = [
            !prefill.name && "full name",
            !prefill.phone && "phone",
            !prefill.email && "email",
            !method && "payment method",
            method === "raast_bank" && !prefill.txRef && "transaction reference (or the user uploads a receipt on screen)",
          ].filter(Boolean);
          return { form_open: true, trip: tr.title, when: tr.date_label, seats, total_pkr: tr.pkr_price * seats, filled: prefill, still_missing: missing };
        }
        case "confirm_booking": {
          if (!document.querySelector("dialog[open] form.bk")) return { error: "No booking form is open." };
          const outcome = await new Promise<Record<string, unknown>>((resolve) => {
            const done = (e: Event) => finish({ booked: true, ...(e as CustomEvent).detail });
            const fail = (e: Event) => finish({ booked: false, problem: (e as CustomEvent).detail?.message });
            const timer = setTimeout(() => finish({ booked: false, problem: "No answer from the booking form." }), 25_000);
            function finish(r: Record<string, unknown>) {
              clearTimeout(timer);
              window.removeEventListener(BOOKING_EVENTS.done, done);
              window.removeEventListener(BOOKING_EVENTS.error, fail);
              resolve(r);
            }
            window.addEventListener(BOOKING_EVENTS.done, done);
            window.addEventListener(BOOKING_EVENTS.error, fail);
            window.dispatchEvent(new Event(BOOKING_EVENTS.submit));
          });
          if (outcome.booked) addMsg("action", t("va.a.confirm"));
          return outcome;
        }
        case "read_page": {
          const dialog = document.querySelector<HTMLElement>("dialog[open]");
          const main = document.querySelector<HTMLElement>("main");
          const text = [dialog ? `POPUP ON SCREEN:\n${dialog.innerText}` : "", main ? `PAGE:\n${main.innerText}` : ""]
            .join("\n\n")
            .replace(/\n{3,}/g, "\n\n")
            .slice(0, 6000);
          addMsg("action", t("va.a.read"));
          return { url: window.location.pathname + window.location.search, text };
        }
        case "close_popup": {
          document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());
          addMsg("action", t("va.a.close"));
          return { ok: true };
        }
        case "set_display": {
          if (args.reset) reset();
          if (typeof args.profile === "string" && prefs.profile !== args.profile) applyProfile(args.profile as Exclude<ProfileId, "none">);
          const level = (v: unknown) => String(Math.min(3, Math.max(0, Math.round(Number(v))))) as Level;
          if (args.text_size !== undefined) setPref("text", level(args.text_size));
          if (args.text_spacing !== undefined) setPref("spacing", level(args.text_spacing));
          if (typeof args.color_mode === "string") setPref("color", args.color_mode as ColorMode);
          if (typeof args.font === "string") setPref("font", args.font as DisplayPrefs["font"]);
          if (typeof args.reading_aid === "string") setPref("guide", args.reading_aid as DisplayPrefs["guide"]);
          if (typeof args.stop_animations === "boolean") setPref("motion", args.stop_animations ? "reduced" : "full");
          if (typeof args.highlight_links === "boolean") setPref("links", args.highlight_links ? "on" : "off");
          addMsg("action", t("va.a.display"));
          return { ok: true };
        }
        case "set_language": {
          setLang(String(args.code));
          addMsg("action", t("va.a.lang"));
          return { ok: true, note: "Reply in the new language from now on." };
        }
        case "set_currency": {
          setCurrency(String(args.code));
          addMsg("action", t("va.a.currency", { code: String(args.code) }));
          return { ok: true };
        }
        case "open_trip_quiz": {
          openQuiz();
          addMsg("action", t("va.a.quiz"));
          return { ok: true };
        }
        default:
          return { error: `Unknown tool ${name}` };
      }
    },
    [router, trips, rates, findTrip, openTrip, prefs.profile, applyProfile, setPref, reset, setLang, setCurrency, openQuiz, addMsg, t],
  );

  /* ---------- conversation loop ---------- */
  const send = useCallback(
    async (text: string, viaVoice: boolean) => {
      const clean = text.trim();
      if (!clean) return;
      voiceModeRef.current = viaVoice;
      stopSpeaking();
      addMsg("user", clean);
      setStatus("thinking");

      let history: Content[] = [...contentsRef.current, { role: "user", parts: [{ text: clean }] }];
      try {
        for (let round = 0; round < 6; round++) {
          const res = await fetch("/api/assistant", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: history, lang, currency, rate: currency === "PKR" ? 1 : rates[currency], path: window.location.pathname + window.location.search }),
          });
          const json = (await res.json().catch(() => ({}))) as { content?: Content; error?: string };
          if (!res.ok || !json.content) throw new Error(json.error || t("va.error"));

          history = [...history, json.content]; // echo the model turn back unchanged
          const calls = json.content.parts.filter((p) => p.functionCall).map((p) => p.functionCall as FunctionCall);
          const reply = json.content.parts
            .filter((p) => typeof p.text === "string" && !p.thought)
            .map((p) => p.text)
            .join(" ")
            .trim();

          if (!calls.length) {
            contentsRef.current = history;
            if (reply) addMsg("assistant", reply);
            speak(reply);
            return;
          }

          const responses: Part[] = [];
          for (const call of calls) {
            let result: Record<string, unknown>;
            try {
              result = await runTool(call.name, call.args ?? {});
            } catch (err) {
              result = { error: err instanceof Error ? err.message : "Action failed" };
            }
            responses.push({ functionResponse: { ...(call.id ? { id: call.id } : {}), name: call.name, response: { result } } });
          }
          history = [...history, { role: "user", parts: responses }];
        }
        contentsRef.current = history;
        setStatus("idle");
      } catch (err) {
        const msg = err instanceof Error ? err.message : t("va.error");
        addMsg("error", msg);
        voiceModeRef.current = false;
        speak(msg);
      }
    },
    [addMsg, lang, currency, rates, runTool, speak, stopSpeaking, t],
  );

  /* ---------- listening ---------- */
  const stopListening = useCallback(() => {
    recRef.current?.stop();
  }, []);

  const startListening = useCallback(() => {
    const Rec = getRecognition();
    if (!Rec) {
      addMsg("error", t("va.noVoice"));
      return;
    }
    stopSpeaking();
    recRef.current?.abort();
    const rec = new Rec();
    rec.lang = SPEECH_LANG[lang] ?? "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else live += r[0].transcript;
      }
      setInterim(finalText || live);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") addMsg("error", t("va.micBlocked"));
      voiceModeRef.current = false;
    };
    rec.onend = () => {
      recRef.current = null;
      setInterim("");
      if (finalText.trim()) void send(finalText, true);
      else setStatus((s) => (s === "listening" ? "idle" : s));
    };
    recRef.current = rec;
    setStatus("listening");
    rec.start();
  }, [addMsg, lang, send, stopSpeaking, t]);
  startListeningRef.current = startListening;

  /* ---------- open / close / shortcut ---------- */
  const openPanel = useCallback(() => {
    setOpen(true);
    setTimeout(() => micRef.current?.focus(), 60);
  }, []);

  const closePanel = useCallback(() => {
    setOpen(false);
    voiceModeRef.current = false;
    recRef.current?.abort();
    stopSpeaking();
    setStatus("idle");
  }, [stopSpeaking]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        if (openRef.current) closePanel();
        else openPanel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPanel, closePanel]);

  useEffect(() => () => stopSpeaking(), [stopSpeaking]);

  const newConversation = () => {
    recRef.current?.abort();
    stopSpeaking();
    contentsRef.current = [];
    setMessages([]);
    setStatus("idle");
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft;
    setDraft("");
    void send(text, false);
  };

  const statusText = status === "listening" ? t("va.listening") : status === "thinking" ? t("va.thinking") : status === "speaking" ? t("va.speaking") : t("va.ready");
  const examples: DictKey[] = ["va.ex1", "va.ex2", "va.ex3", "va.ex4"];

  return (
    <>
      {!open ? (
        <button type="button" className={`va-fab${compact || formPage || typing ? " compact" : ""}${typing ? " typing" : ""}`} onClick={openPanel} aria-keyshortcuts="Alt+A" aria-label={t("va.open")} title={`${t("va.open")} · ${t("va.shortcut")}`}>
          <Mic aria-hidden /> <span>{t("va.open")}</span>
        </button>
      ) : null}

      {open ? (
        <section
          className="va-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="va-title"
          onKeyDown={(e) => {
            if (e.key === "Escape") closePanel();
          }}
        >
          <header className="va-head">
            <h2 id="va-title">
              <Mic aria-hidden /> {t("va.open")}
            </h2>
            <div className="va-head-actions">
              <button type="button" className="va-icon" onClick={newConversation} aria-label={t("va.clear")} title={t("va.clear")}>
                <RotateCcw aria-hidden />
              </button>
              <button
                type="button"
                className="va-icon"
                aria-pressed={readAloud}
                onClick={() => {
                  if (readAloud) stopSpeaking();
                  setReadAloud((v) => !v);
                }}
                aria-label={t("va.readAloud")}
                title={t("va.readAloud")}
              >
                {readAloud ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
              </button>
              <button type="button" className="va-icon" onClick={closePanel} aria-label={t("common.close")} title={t("common.close")}>
                <X aria-hidden />
              </button>
            </div>
          </header>

          <ol className="va-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
            <li className="va-msg assistant">{t("va.intro")}</li>
            {messages.map((m) => (
              <li key={m.id} className={`va-msg ${m.kind}`}>
                {m.kind === "action" ? <Check aria-hidden /> : m.kind === "error" ? <AlertCircle aria-hidden /> : null}
                <span>{m.text}</span>
              </li>
            ))}
            {interim ? (
              <li className="va-msg user interim" aria-hidden="true">
                {interim}
              </li>
            ) : null}
          </ol>

          {messages.length === 0 ? (
            <div className="va-examples">
              <p>{t("va.try")}</p>
              {examples.map((k) => (
                <button key={k} type="button" onClick={() => void send(t(k), false)}>
                  “{t(k)}”
                </button>
              ))}
            </div>
          ) : null}

          <p className={`va-status ${status}`} role="status">
            <span className="va-dot" aria-hidden /> {statusText}
          </p>

          <div className="va-controls">
            {status === "speaking" ? (
              <button type="button" className="va-mic stop" onClick={() => { voiceModeRef.current = false; stopSpeaking(); setStatus("idle"); }}>
                <Square aria-hidden />
                <span>{t("va.stopSpeaking")}</span>
              </button>
            ) : (
              <button
                ref={micRef}
                type="button"
                className={`va-mic${status === "listening" ? " live" : ""}`}
                onClick={() => (status === "listening" ? stopListening() : startListening())}
                disabled={status === "thinking"}
                aria-pressed={status === "listening"}
              >
                <Mic aria-hidden />
                <span>{status === "listening" ? t("va.stopMic") : t("va.mic")}</span>
              </button>
            )}
            <form className="va-type" onSubmit={onSubmit}>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t("va.placeholder")} aria-label={t("va.placeholder")} disabled={status === "thinking"} />
              <button type="submit" className="va-send" aria-label={t("va.send")} disabled={!draft.trim() || status === "thinking"}>
                <Send aria-hidden />
              </button>
            </form>
            <p className="va-hint">{t("va.shortcut")}</p>
          </div>
        </section>
      ) : null}
    </>
  );
}

