"use client";

import { CalendarClock, Check, Eye, EyeOff, Loader2, Pause, Play, Ticket } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useDisplayPrefs } from "./DisplayPrefs";
import { HERO_SLIDES } from "./HeroSlideshow";
import type { DictKey } from "@/lib/i18n";
import { getBrowserClient } from "@/lib/supabase/client";
import { useLocale } from "./LocaleProvider";
import { LogoMark } from "./Logo";
import { useWait } from "./WaitOverlay";
import { useSessionUser } from "./useSessionUser";
import { useContentTranslation } from "./ContentTranslation";
import { useAllTrips } from "./TripsContext";

/**
 * "Continue with Google" appears only once Google sign-in has been switched
 * on in Supabase (Authentication → Providers → Google) and
 * NEXT_PUBLIC_GOOGLE_SIGNIN=on is set, so the button never leads to an error.
 */
const GOOGLE_SIGNIN = process.env.NEXT_PUBLIC_GOOGLE_SIGNIN === "on";

/** The trip slug in a "next" link such as /hikes?reserve=fairy-meadows. */
function reservedSlug(next: string | null): string | null {
  if (!next) return null;
  try {
    return new URL(next, "https://x.invalid").searchParams.get("reserve");
  } catch {
    return null;
  }
}

const SLIDE_MS = 6500;
const slideSrc = (id: string, w: number) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

/** Split layout: inspiring photo panel + sign-in / sign-up card (or the member's account when signed in). */
export function LoginPanel() {
  const { user, loading } = useSessionUser();
  const params = useSearchParams();
  const updatingPassword = params.get("mode") === "update";

  return (
    <div className="auth">
      <AuthVisual />
      <div className="auth-card">
        {loading ? (
          <div aria-busy="true">
            <div className="sk" style={{ height: 34, width: "60%", marginBottom: 14 }} />
            <div className="sk" style={{ height: 16, width: "80%", marginBottom: 28 }} />
            <div className="sk" style={{ height: 50, marginBottom: 14 }} />
            <div className="sk" style={{ height: 50, marginBottom: 14 }} />
            <div className="sk" style={{ height: 54, borderRadius: 999 }} />
          </div>
        ) : user && updatingPassword ? (
          <NewPasswordForm />
        ) : user ? (
          <RedirectToDashboard />
        ) : (
          <AuthForm />
        )}
      </div>
    </div>
  );
}

/** Photo panel beside the form: the same rotating Pakistan photos as the home page. */
function AuthVisual() {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const { reducedMotion } = useDisplayPrefs();
  const [index, setIndex] = useState(0);
  // null = follow the motion preference; true/false = the visitor pressed pause/play.
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const paused = userPaused ?? reducedMotion;
  // Load each photo only when it's next up, not all seven at once.
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([0, 1]));

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setIndex((i) => {
        const n = (i + 1) % HERO_SLIDES.length;
        setMounted((m) => (m.has((n + 1) % HERO_SLIDES.length) ? m : new Set([...m, n, (n + 1) % HERO_SLIDES.length])));
        return n;
      });
    }, SLIDE_MS);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <aside className="auth-visual">
      {HERO_SLIDES.map((sl, i) =>
        mounted.has(i) ? (
          <img
            key={sl.id}
            className={`hero-slide${i === index ? " on" : ""}`}
            src={slideSrc(sl.id, 1280)}
            srcSet={[960, 1280, 1920].map((w) => `${slideSrc(sl.id, w)} ${w}w`).join(", ")}
            sizes="(max-width: 900px) 100vw, 50vw"
            alt=""
            aria-hidden="true"
            loading={i === 0 ? "eager" : "lazy"}
            decoding="async"
            style={{ objectPosition: sl.pos }}
          />
        ) : null,
      )}
      {/* WCAG 2.2.2: auto-advancing content must be pausable */}
      <button
        type="button"
        className="hero-pause auth-pause"
        onClick={() => setUserPaused(!paused)}
        aria-label={paused ? t("hero.play") : t("hero.pause")}
        title={paused ? t("hero.play") : t("hero.pause")}
      >
        {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
      <div className="auth-visual-in" aria-hidden="true">
        <LogoMark size={56} className="auth-logo" />
        <h2>{t("auth.panelTitle")}</h2>
        <p>{t("auth.panelSub")}</p>
        <ul>
          {(["auth.perk1", "auth.perk2", "auth.perk3"] as const).map((k) => (
            <li key={k}>
              <span className="auth-tick">
                <Check />
              </span>
              {t(k)}
            </li>
          ))}
        </ul>
        <span className="auth-photo-credit">{tr(HERO_SLIDES[index].place)}</span>
      </div>
    </aside>
  );
}

/** Google's "G" logo (brand colours), for the Continue with Google button. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Maps Supabase auth errors to plain-language messages (Nielsen #9). */
function friendlyError(err: unknown): DictKey {
  const e = err as { code?: string; message?: string } | null;
  const code = e?.code ?? "";
  const msg = (e?.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "auth.errInvalid";
  if (code === "user_already_exists" || msg.includes("already registered")) return "auth.errExists";
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) return "auth.errUnconfirmed";
  return "auth.errGeneric";
}

function passwordStrength(pw: string): 0 | 1 | 2 | 3 {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d|[^A-Za-z]/.test(pw)) s++;
  return Math.max(1, s) as 1 | 2 | 3;
}

function PasswordField({
  id, value, onChange, autoComplete, showMeter,
}: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; showMeter?: boolean }) {
  const { t } = useLocale();
  const [show, setShow] = useState(false);
  const strength = passwordStrength(value);
  const labels: DictKey[] = ["auth.pwWeak", "auth.pwWeak", "auth.pwOk", "auth.pwStrong"];
  return (
    <>
      <div className="pw-wrap">
        <input
          id={id}
          type={show ? "text" : "password"}
          required
          minLength={showMeter ? 8 : 1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-describedby={showMeter ? `${id}-hint` : undefined}
        />
        <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-label={show ? t("auth.hidePw") : t("auth.showPw")} aria-pressed={show}>
          {show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </button>
      </div>
      {showMeter ? (
        <div className="pw-meta" id={`${id}-hint`}>
          <div className={`pw-meter s${strength}`} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span>{value ? t(labels[strength]) : t("auth.pwHint")}</span>
        </div>
      ) : null}
    </>
  );
}

function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  // Reserving a seat or planning a custom trip sends visitors here first; say why.
  const gate = params.get("reason") === "book" ? "book" : params.get("reason") === "custom" ? "custom" : null;
  const forBooking = gate !== null;
  const { t, price } = useLocale();
  const { tr } = useContentTranslation();
  const supabase = getBrowserClient();
  // Reserving a seat: show which trip, so nobody has to remember it (H6 recognition rather than recall).
  const slug = gate === "book" ? reservedSlug(next) : null;
  const chosenTrip = useAllTrips().find((x) => x.slug === slug) ?? null;

  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const wait = useWait();

  const switchMode = (m: "signin" | "signup") => {
    setMode(m);
    setError(null);
    setInfo(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!supabase) return setError(t("auth.errOffline"));
    setBusy(true);
    wait.start(mode);
    try {
      if (mode === "signin") {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
        const dest = safeNext(next) ?? (await homeForUser(data.user.id));
        wait.stopOnNavigate(); // keep the status up until the account page has loaded
        router.replace(dest);
        router.refresh();
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim(), phone: phone.trim() },
            // After confirming their email, bring them back to where they were (e.g. the trip they were reserving).
            emailRedirectTo: `${window.location.origin}/login${safeNext(next) ? `?next=${encodeURIComponent(safeNext(next)!)}` : ""}`,
          },
        });
        if (err) throw err;
        if (!data.session) {
          wait.stop();
          setInfo(t("auth.checkEmail", { email: email.trim() }));
        } else {
          wait.stopOnNavigate();
          router.replace(safeNext(next) ?? "/account");
        }
        router.refresh();
      }
    } catch (err) {
      wait.stop();
      setError(t(friendlyError(err)));
    } finally {
      setBusy(false);
    }
  };

  // One tap with a Google account: no form, no email to confirm (H7 flexibility and efficiency).
  const google = async () => {
    if (!supabase) return setError(t("auth.errOffline"));
    setError(null);
    const back = safeNext(next);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/login${back ? `?next=${encodeURIComponent(back)}` : ""}` },
    });
    if (err) setError(t("auth.errGeneric"));
  };

  const forgot = async () => {
    setError(null);
    setInfo(null);
    if (!supabase) return setError(t("auth.errOffline"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setInfo(t("auth.resetNeedEmail"));
      document.getElementById("auth-email")?.focus();
      return;
    }
    setBusy(true);
    await wait.run("reset", () => supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/login?mode=update` }));
    setBusy(false);
    // Same message whether or not the account exists (doesn't leak who is registered).
    setInfo(t("auth.resetSent", { email: email.trim() }));
  };

  return (
    <>
      <div className="seg auth-tabs" role="tablist" aria-label={t("login.title")}>
        <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "on" : undefined} onClick={() => switchMode("signin")}>
          {t("auth.tabSignIn")}
        </button>
        <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : undefined} onClick={() => switchMode("signup")}>
          {t("auth.tabSignUp")}
        </button>
      </div>

      <h1 className="auth-title">{mode === "signin" ? t("auth.welcomeBack") : t("auth.joinTitle")}</h1>
      <p className="auth-sub">{mode === "signin" ? t("auth.signInSub") : t("auth.signUpSub")}</p>
      {forBooking ? (
        <div className="book-gate" role="status">
          <span className="book-gate-icon" aria-hidden="true">
            {gate === "custom" ? <CalendarClock /> : <Ticket />}
          </span>
          <div>
            <strong>{t(gate === "custom" ? "auth.customNeedsTitle" : "auth.bookNeedsTitle")}</strong>
            <p>{t(gate === "custom" ? "auth.customNeedsAccount" : "auth.bookNeedsAccount")}</p>
            {chosenTrip ? (
              <p className="book-gate-trip">
                <span className="vh">{t("auth.yourTrip")}: </span>
                {chosenTrip.image_url ? <img src={chosenTrip.image_url} alt="" /> : null}
                <span>
                  <b>{tr(chosenTrip.title)}</b>
                  <small>
                    {tr(chosenTrip.date_label)} · <span dir="ltr">{price(chosenTrip.pkr_price)}</span> {t("trip.perPerson")}
                  </small>
                </span>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {GOOGLE_SIGNIN ? (
        <>
          <button type="button" className="btn g auth-google" onClick={google} disabled={busy}>
            <GoogleMark /> {t("auth.google")}
          </button>
          <div className="auth-or">
            <span>{t("auth.or")}</span>
          </div>
        </>
      ) : null}

      <form onSubmit={onSubmit} className="auth-form">
        {mode === "signup" ? (
          <>
            <div className="auth-field">
              <label htmlFor="auth-name">{t("login.fullName")}</label>
              <input id="auth-name" required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={t("ct.namePh")} autoComplete="name" />
            </div>
            <div className="auth-field">
              <label htmlFor="auth-phone">
                {t("custom.phone")} <small>({t("ct.optional")})</small>
              </label>
              <input id="auth-phone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t("ct.phonePh")} autoComplete="tel" />
            </div>
          </>
        ) : null}

        <div className="auth-field">
          <label htmlFor="auth-email">{t("login.email")}</label>
          <input id="auth-email" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </div>

        <div className="auth-field">
          <div className="auth-label-row">
            <label htmlFor="auth-pw">{t("login.password")}</label>
            {mode === "signin" ? (
              <button type="button" className="link-btn auth-forgot" onClick={forgot} disabled={busy}>
                {t("auth.forgot")}
              </button>
            ) : null}
          </div>
          <PasswordField
            id="auth-pw"
            value={password}
            onChange={setPassword}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            showMeter={mode === "signup"}
          />
        </div>

        {error ? (
          <p className="auth-msg err-box" role="alert">
            {error}
          </p>
        ) : null}
        {info ? (
          <p className="auth-msg info-box" role="status">
            {info}
          </p>
        ) : null}

        <button className="btn auth-submit" type="submit" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          {mode === "signin" ? t("login.signIn") : t("login.create")}
        </button>
      </form>

      <p className="auth-switch">
        {mode === "signin" ? t("login.new") : t("login.member")}{" "}
        <button type="button" className="link-btn text-link" onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}>
          {mode === "signin" ? t("login.createLink") : t("login.signInLink")}
        </button>
      </p>

      {forBooking ? null : (
        <>
          <div className="auth-divider">
            <span />
          </div>
          <Link className="btn g auth-guest" href="/hikes">
            {t("auth.continueGuest")}
          </Link>
        </>
      )}
    </>
  );
}

function NewPasswordForm() {
  const router = useRouter();
  const { t } = useLocale();
  const supabase = getBrowserClient();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const wait = useWait();

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    wait.start("password");
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      wait.stop();
      return setError(t(friendlyError(err)));
    }
    wait.stop();
    setDone(true);
    setTimeout(() => router.replace("/account"), 1200);
  };

  return (
    <>
      <h1 className="auth-title">{t("auth.newPwTitle")}</h1>
      {done ? (
        <p className="auth-msg info-box" role="status">
          {t("auth.pwUpdated")}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="auth-form">
          <div className="auth-field">
            <label htmlFor="auth-newpw">{t("login.password")}</label>
            <PasswordField id="auth-newpw" value={password} onChange={setPassword} autoComplete="new-password" showMeter />
          </div>
          {error ? (
            <p className="auth-msg err-box" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn auth-submit" type="submit" disabled={busy || password.length < 8}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {t("auth.newPwSave")}
          </button>
        </form>
      )}
    </>
  );
}

/** Only same-site relative paths are allowed as ?next= (prevents open redirects). */
function safeNext(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

/**
 * Role-based landing page, as on standard sites: admins go to the admin
 * portal, members to their own dashboard. The role comes from the
 * profiles table (the server re-checks it on every admin page).
 */
async function homeForUser(userId: string): Promise<string> {
  const { data } = (await getBrowserClient()?.from("profiles").select("role").eq("id", userId).maybeSingle()) ?? { data: null };
  return data?.role === "admin" ? "/admin" : "/account";
}

/** Already signed in → their home (admin portal or member dashboard). */
function RedirectToDashboard() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useSessionUser();
  useEffect(() => {
    if (!user) return;
    const next = safeNext(params.get("next"));
    if (next) router.replace(next);
    else homeForUser(user.id).then((dest) => router.replace(dest));
  }, [router, params, user]);
  return <div className="sk" style={{ height: 320 }} aria-busy="true" />;
}
