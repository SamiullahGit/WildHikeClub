"use client";

import { BellRing, CalendarCheck, Clock, Info, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useWait } from "./WaitOverlay";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MAX_PROOF_BYTES, PAYMENT, PROOF_MIME_TYPES, SITE, whatsappLink } from "@/lib/config";
import type { PaymentMethod, Trip } from "@/lib/types";
import { Dialog } from "./Dialog";
import { useOpenTrip, type OpenTripOptions } from "./TripModalProvider";
import { similarOpenTrips, useAllTrips } from "./TripsContext";
import { useLocale } from "./LocaleProvider";
import { Price } from "./Price";
import { useSessionUser } from "./useSessionUser";
import { WeatherPanel } from "./Weather";
import { useContentTranslation } from "./ContentTranslation";
import { hasDeparted, isBookable } from "@/lib/availability";

type Step = "details" | "book" | "done";
type BookingResult = { bookingCode: string; amountLabel: string };

/** Events the voice assistant uses to submit a booking and hear the outcome. */
export const BOOKING_EVENTS = {
  submit: "wild:assistant-submit-booking",
  done: "wild:booking-done",
  error: "wild:booking-error",
} as const;

export function TripDetailModal({
  trip, options, instanceKey, onClose,
}: { trip: Trip | null; options?: OpenTripOptions; instanceKey?: string; onClose: () => void }) {
  return (
    <Dialog open={trip !== null} onClose={onClose} className="dg trip-dg" labelledBy="tripTitle">
      {trip ? <TripDetailBody key={instanceKey || trip.id} trip={trip} options={options} onClose={onClose} /> : null}
    </Dialog>
  );
}

const STEP_KEYS = ["steps.details", "steps.book", "steps.done"] as const;

/** Progress indicator for the 3-step booking flow (Nielsen #1: visibility of system status). */
function Steps({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useLocale();
  return (
    <div className="steps">
      <div className="steps-bar" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= step ? "on" : undefined} />
        ))}
      </div>
      <p>{t("steps.label", { n: step, total: 3, name: t(STEP_KEYS[step - 1]) })}</p>
    </div>
  );
}

function CloseX({ onClose }: { onClose: () => void }) {
  const { t } = useLocale();
  return (
    <button type="button" className="dg-close" onClick={onClose} aria-label={t("common.close")} title={t("common.close")}>
      <X width={20} height={20} aria-hidden />
    </button>
  );
}

function TripDetailBody({ trip, options, onClose }: { trip: Trip; options?: OpenTripOptions; onClose: () => void }) {
  const { currency, currencyMeta, price, t } = useLocale();
  const { tr, isMachine } = useContentTranslation();
  const { user, loading: userLoading } = useSessionUser();
  const router = useRouter();
  const pathname = usePathname();
  const prefill = options?.prefill;
  const departed = hasDeparted(trip.start_date);
  const [step, setStep] = useState<Step>(options?.book && isBookable(trip) ? "book" : "details");
  const formRef = useRef<HTMLFormElement>(null);
  const [result, setResult] = useState<BookingResult | null>(null);

  const maxSeats = Math.max(0, Math.min(trip.seats_left, 10));
  const soldOut = maxSeats === 0;
  // Sold out: offer a waitlist and trips that still have seats, instead of a dead end (H5).
  const allTrips = useAllTrips();
  const openTrip = useOpenTrip();
  const similar = soldOut || departed ? similarOpenTrips(trip, allTrips) : [];

  // Form state
  const [name, setName] = useState(prefill?.name ?? "");
  const [email, setEmail] = useState(prefill?.email ?? "");
  const [phone, setPhone] = useState(prefill?.phone ?? "");
  const [seats, setSeats] = useState(Math.min(Math.max(1, prefill?.seats ?? 1), Math.max(1, Math.min(trip.seats_left, 10))));
  const [method, setMethod] = useState<PaymentMethod>(prefill?.method ?? (currencyMeta.intl ? "card_intl" : "raast_bank"));
  const [txRef, setTxRef] = useState(prefill?.txRef ?? "");
  const [proof, setProof] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const wait = useWait();

  useEffect(() => {
    if (!user) return;
    setEmail((v) => v || user.email || "");
    setName((v) => v || (user.user_metadata?.full_name as string | undefined) || "");
    setPhone((v) => v || (user.user_metadata?.phone as string | undefined) || "");
  }, [user]);

  const totalPkr = trip.pkr_price * seats;
  // Policy (FAQ, payment details, custom trips): a 50% advance confirms the seat.
  const advancePkr = Math.ceil(totalPkr / 2);

  // Reserving a seat needs a member account: send visitors to sign up, then bring them back to this trip.
  const needsAccount = step === "book" && !userLoading && !user;
  const sentToSignUp = useRef(false);
  useEffect(() => {
    if (!needsAccount || sentToSignUp.current) return;
    sentToSignUp.current = true;
    const here = new URLSearchParams(window.location.search);
    here.set("reserve", trip.slug);
    const back = `${pathname}?${here.toString()}`;
    onClose();
    router.push(`/login?mode=signup&reason=book&next=${encodeURIComponent(back)}`);
  }, [needsAccount, pathname, router, trip.slug, onClose]);

  // The voice assistant can submit the form — only after the user has confirmed out loud.
  useEffect(() => {
    if (step !== "book") return;
    const onSubmitRequest = () => {
      const form = formRef.current;
      if (!form) return;
      if (!form.checkValidity()) {
        const missing = Array.from(form.querySelectorAll<HTMLInputElement>("input:invalid, select:invalid"))
          .map((el) => form.querySelector<HTMLLabelElement>(`label[for="${el.id}"]`)?.textContent?.trim() || el.name || el.id);
        form.reportValidity();
        window.dispatchEvent(new CustomEvent(BOOKING_EVENTS.error, { detail: { message: `Missing or invalid: ${missing.join(", ")}` } }));
        return;
      }
      form.requestSubmit();
    };
    window.addEventListener(BOOKING_EVENTS.submit, onSubmitRequest);
    return () => window.removeEventListener(BOOKING_EVENTS.submit, onSubmitRequest);
  }, [step]);

  const onFile = (f: File | null) => {
    setError(null);
    if (f && !PROOF_MIME_TYPES.includes(f.type)) {
      setError("JPG, PNG, WEBP, HEIC / PDF");
      return setProof(null);
    }
    if (f && f.size > MAX_PROOF_BYTES) {
      setError("Max 5 MB");
      return setProof(null);
    }
    setProof(f);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (method === "raast_bank" && !proof && !txRef.trim()) {
      setError(t("book.needProof"));
      window.dispatchEvent(new CustomEvent(BOOKING_EVENTS.error, { detail: { message: t("book.needProof") } }));
      return;
    }
    setSubmitting(true);
    wait.start("booking");
    try {
      const fd = new FormData();
      fd.set("trip_id", trip.id);
      fd.set("customer_name", name.trim());
      fd.set("customer_email", email.trim());
      fd.set("customer_phone", phone.trim());
      fd.set("seats_booked", String(seats));
      fd.set("currency_code", currency);
      fd.set("payment_method", method);
      if (txRef.trim()) fd.set("transaction_ref", txRef.trim());
      if (proof) fd.set("proof", proof);

      const res = await fetch("/api/bookings", { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as { bookingCode?: string; error?: string };
      if (!res.ok || !json.bookingCode) throw new Error(json.error || "Could not create booking. Please try again.");
      setResult({ bookingCode: json.bookingCode, amountLabel: price(advancePkr) });
      setStep("done");
      window.dispatchEvent(new CustomEvent(BOOKING_EVENTS.done, { detail: { bookingCode: json.bookingCode, amount: price(advancePkr) } }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setError(message);
      window.dispatchEvent(new CustomEvent(BOOKING_EVENTS.error, { detail: { message } }));
    } finally {
      wait.stop();
      setSubmitting(false);
    }
  };

  if (step === "done" && result) {
    const waText = `Hi WILD! Booking ${result.bookingCode} for ${trip.title} (${trip.date_label}), ${seats} seat(s). Name: ${name}.`;
    return (
      <div className="dl" style={{ paddingTop: 26 }}>
        <CloseX onClose={onClose} />
        <Steps step={3} />
        <h3 id="tripTitle">{t("done.title")}</h3>
        <p className="meta">
          <strong>{tr(trip.title)}</strong> ({tr(trip.date_label)}) · {seats === 1 ? t("book.seat1") : t("book.seatsN", { n: seats })}
          <br />
          {t("done.code")}
        </p>
        <p className="ok-badge" dir="ltr">
          {result.bookingCode}
        </p>
        {/* The seat is only held until the payment is checked: say so prominently, not in small grey text (H1). */}
        <p className="done-pending" role="status">
          <Clock aria-hidden />
          <span>{method === "raast_bank" ? t("done.raast") : t("done.card", { amount: result.amountLabel })}</span>
        </p>
        <div className="acts">
          <a className="btn g" href={whatsappLink(SITE.whatsappNumber, waText)} target="_blank" rel="noopener noreferrer">
            {t("done.whatsapp")}
          </a>
          {/* Tell members where this booking lives from now on (usability-test finding). */}
          <Link className="btn g" href="/account?view=bookings" onClick={onClose}>
            <CalendarCheck width={18} height={18} aria-hidden /> {t("done.myBookings")}
          </Link>
          <button className="btn" type="button" onClick={onClose}>
            {t("done.done")}
          </button>
        </div>
      </div>
    );
  }

  if (step === "book" && !user) {
    return <div className="sk" style={{ height: 320 }} aria-busy="true" />;
  }

  if (step === "book") {
    return (
      <form ref={formRef} className="dl bk" style={{ paddingTop: 26 }} onSubmit={submit}>
        <CloseX onClose={onClose} />
        <Steps step={2} />
        <div className="meta">
          {tr(trip.region)} · {tr(trip.date_label)}
        </div>
        <h3 id="tripTitle">{t("book.title")}</h3>
        <p className="meta" style={{ margin: "6px 0 0" }}>
          {tr(trip.title)}
        </p>

        <label htmlFor="bkName">{t("book.fullName")}</label>
        <input id="bkName" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("ct.namePh")} autoComplete="name" />

        <div className="row2">
          <div>
            <label htmlFor="bkEmail">{t("book.email")}</label>
            <input id="bkEmail" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          </div>
          <div>
            <label htmlFor="bkPhone">{t("book.phone")}</label>
            <input id="bkPhone" type="tel" dir="ltr" required minLength={10} maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92 300 0000000" autoComplete="tel" />
          </div>
        </div>

        <label htmlFor="bkSeats">{t("book.seats")}</label>
        <select id="bkSeats" value={seats} onChange={(e) => setSeats(Number(e.target.value))}>
          {Array.from({ length: maxSeats }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n === 1 ? t("book.seat1") : t("book.seatsN", { n })}
            </option>
          ))}
        </select>

        <label>{t("book.method")}</label>
        <div className="pay-opts" role="radiogroup" aria-label={t("book.method")}>
          <button type="button" role="radio" aria-checked={method === "raast_bank"} className={`pay-opt${method === "raast_bank" ? " on" : ""}`} onClick={() => setMethod("raast_bank")}>
            <strong>{t("book.raast")}</strong>
            <small>{t("book.raastSub")}</small>
          </button>
          <button type="button" role="radio" aria-checked={method === "card_intl"} className={`pay-opt${method === "card_intl" ? " on" : ""}`} onClick={() => setMethod("card_intl")}>
            <strong>{t("book.card")}</strong>
            <small>{t("book.cardSub")}</small>
          </button>
        </div>

        {method === "raast_bank" ? (
          <>
            <div className="pay-box">
              <strong>{t("pay.accountTitle")}</strong> {PAYMENT.accountTitle}
              <br />
              <strong>JazzCash / Raast ID:</strong> <span dir="ltr">{PAYMENT.raastId}</span>
              <br />
              {PAYMENT.iban ? (
                <>
                  <strong>IBAN:</strong> <span dir="ltr">{PAYMENT.iban}</span>
                  <br />
                </>
              ) : null}
              <br />
              <span className="meta">{t("pay.policyText")}</span>
            </div>
            <p className="pay-note">{t("book.refundNote")}</p>
            <label htmlFor="bkProof">{t("book.receipt")}</label>
            <input id="bkProof" type="file" accept={PROOF_MIME_TYPES.join(",")} onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
            <label htmlFor="bkRef">{t("book.ref")}</label>
            <input id="bkRef" dir="ltr" maxLength={80} value={txRef} onChange={(e) => setTxRef(e.target.value)} placeholder="RAAST-48291034" />
          </>
        ) : (
          <div className="pay-box">{t("book.cardInfo", { amount: price(advancePkr) })}</div>
        )}

        <div className="pr" style={{ marginTop: 16 }}>
          <b>{price(totalPkr)}</b>
          <span className="meta">
            {t("book.total")} · {seats} × {price(trip.pkr_price)} ({currency})
          </span>
        </div>
        <p className="advance-line">{t("book.advanceNow", { amount: price(advancePkr) })}</p>
        {currency !== "PKR" ? (
          <p className="meta" style={{ margin: "4px 0 0" }}>
            {t("book.fxNote", { currency })}
          </p>
        ) : null}

        {error ? (
          <p className="err" role="alert">
            {error}
          </p>
        ) : null}

        <p className="help-line">
          {t("book.help")}{" "}
          <a href={whatsappLink(SITE.whatsappNumber, `Hi WILD! I have a question about ${trip.title} (${trip.date_label}).`)} target="_blank" rel="noopener noreferrer">
            {t("book.helpLink")}
          </a>
        </p>

        <div className="acts dl-sticky">
          <button className="btn g" type="button" onClick={() => setStep("details")} disabled={submitting}>
            {t("book.back")}
          </button>
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {submitting ? t("book.submitting") : t("book.confirm")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="dl">
      <CloseX onClose={onClose} />
      <div className="cv">{trip.image_url ? <img src={trip.image_url} alt={tr(trip.title)} /> : null}</div>
      <Steps step={1} />
      <div className="meta">
        {tr(trip.region)} · {tr(trip.date_label)} · {t(`diff.${trip.difficulty}`)}
      </div>
      <h3 id="tripTitle">{tr(trip.title)}</h3>
      <p className="meta">{tr(trip.summary)}</p>
      {isMachine ? <p className="auto-tr">{t("common.autoTranslated")}</p> : null}
      <p className="diff-help">
        <Info aria-hidden />
        <span>{t(`diff.help.${trip.difficulty}`)}</span>
      </p>
      <WeatherPanel trip={trip} />
      {trip.itinerary.length ? (
        <>
          <h4>{t("trip.itinerary")}</h4>
          <ol>
            {trip.itinerary.map((s, i) => (
              <li key={i}>{tr(s)}</li>
            ))}
          </ol>
        </>
      ) : null}
      {trip.includes.length ? (
        <>
          <h4>{t("trip.included")}</h4>
          {trip.includes.map((inc) => (
            <div className="tier" key={inc}>
              <span>{tr(inc)}</span>
              <strong>{t("trip.includedTag")}</strong>
            </div>
          ))}
        </>
      ) : null}
      {similar.length ? (
        <>
          <h4>{t("trip.similar")}</h4>
          <ul className="similar-trips">
            {similar.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => openTrip(x)}>
                  {x.image_url ? <img src={x.image_url} alt="" loading="lazy" /> : null}
                  <span>
                    <strong>{tr(x.title)}</strong>
                    <small>
                      {tr(x.date_label)} · {t(`diff.${x.difficulty}`)} · {price(x.pkr_price)} · {t("card.spotsLeft", { n: x.seats_left })}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {/* Price and the next step stay visible while the itinerary scrolls (H1, Fitts's law). */}
      <div className="dl-foot dl-sticky">
        <div>
          <div className="pr">
            <Price pkr={trip.pkr_price} oldPkr={trip.old_pkr_price} />{" "}
            <span className="meta">
              {t("trip.perPerson")} ({currency})
            </span>
          </div>
          <p className="meta" style={{ margin: "2px 0 0" }}>
            {departed ? t("trip.departedMsg") : soldOut ? t("trip.soldOutMsg") : t("trip.spotsOf", { n: trip.seats_left, total: trip.total_seats })}
          </p>
        </div>
        <div className="acts">
          <button className="btn g" type="button" onClick={onClose}>
            {t("common.close")}
          </button>
          {departed ? null : soldOut ? (
            <a
              className="btn"
              href={whatsappLink(SITE.whatsappNumber, `Hi WILD! ${trip.title} (${trip.date_label}) is sold out. Please add me to the waitlist and message me if a seat opens up.`)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <BellRing aria-hidden /> {t("trip.waitlist")}
            </a>
          ) : (
            <button className="btn" type="button" onClick={() => setStep("book")}>
              {t("card.reserve")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
