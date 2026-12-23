"use client";

import { Check, Loader2, MessageCircle, Minus, Plus } from "lucide-react";
import { useWait } from "./WaitOverlay";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { SITE, whatsappLink } from "@/lib/config";
import { formatShortDate, todayISO } from "@/lib/dates";
import { HTML_LANG, type DictKey } from "@/lib/i18n";
import { Dialog } from "./Dialog";
import { useLocale } from "./LocaleProvider";
import { useProfile } from "./useProfile";

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=480&h=300&q=70`;

/** Destination cards (recognition over recall). Photos: Unsplash License. */
export const DESTINATIONS = [
  { name: "Hunza & Khunjerab", photo: img("photo-1646514323421-094bb563cd37") },
  { name: "Skardu & Deosai", photo: img("photo-1661596420529-7c7113a133e3") },
  { name: "Fairy Meadows", photo: img("photo-1600112779260-17997d2d409d") },
  { name: "Swat & Kalam", photo: img("photo-1649279585660-b29ab13b93a8") },
  { name: "Neelum Valley", photo: img("photo-1659553761498-6a8728fbf281") },
  { name: "Galiyat Day Hike", photo: img("photo-1631042981894-e08aa99b897f") },
];
const OTHER = "__other";
const CUSTOM = "__custom";

const LENGTHS: { value: string; key: DictKey; en: string }[] = [
  { value: "1", key: "ct.len1", en: "1 day" },
  { value: "2-3", key: "ct.len2", en: "2–3 days" },
  { value: "4-5", key: "ct.len3", en: "4–5 days" },
  { value: "6+", key: "ct.len4", en: "6+ days" },
  { value: CUSTOM, key: "ct.lenCustom", en: "Custom" },
];
const CITIES = ["Islamabad", "Lahore", "Faisalabad", OTHER];

const MIN_GROUP = 4;
const MAX_GROUP = 100;

type Errors = Partial<Record<"dest" | "other" | "len" | "pickup" | "name" | "phone", DictKey>>;

export function CustomTripForm() {
  const { t, lang } = useLocale();
  const locale = HTML_LANG[lang] ?? lang.toLowerCase();

  const [dest, setDest] = useState<string | null>(null);
  const [other, setOther] = useState("");
  const [startDate, setStartDate] = useState("");
  const [length, setLength] = useState<string | null>(null);
  const [lengthCustom, setLengthCustom] = useState("");
  const [flexible, setFlexible] = useState(false);
  const [group, setGroup] = useState(10);
  const [pickup, setPickup] = useState<string | null>("Islamabad");
  const [pickupOther, setPickupOther] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const wait = useWait();
  const [offline, setOffline] = useState(false);
  const [done, setDone] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  // Members only (the middleware sends visitors to sign up first): start with
  // the name and phone from their profile so there's less to type.
  const { user, profile, displayName } = useProfile();
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !user) return;
    if (!profile && !displayName) return;
    prefilled.current = true;
    setName((n) => n || profile?.full_name?.trim() || displayName);
    setPhone((p) => p || profile?.phone || "");
  }, [user, profile, displayName]);

  const destination = dest === OTHER ? other.trim() : dest ?? "";
  const lengthLabel = LENGTHS.find((l) => l.value === length);
  // What the visitor actually chose, in English (for the admin) and translated (for the summary).
  const lengthEn = length === CUSTOM ? lengthCustom.trim() : lengthLabel?.en ?? "";
  const lengthShown = length === CUSTOM ? lengthCustom.trim() || null : lengthLabel ? t(lengthLabel.key) : null;
  const pickupEn = pickup === OTHER ? pickupOther.trim() : pickup ?? "";
  const pickupShown = pickup === OTHER ? pickupOther.trim() || null : pickup;

  /** Request in plain English for the admin team (and the WhatsApp fallback). */
  const composeDetails = () =>
    [
      startDate ? `Preferred start: ${startDate}${flexible ? " (flexible)" : ""}` : flexible ? "Dates: flexible" : null,
      lengthEn ? `Trip length: ${lengthEn}` : null,
      pickupEn ? `Pickup city: ${pickupEn}` : null,
    ]
      .filter(Boolean)
      .join("\n");

  const fullNotes = () => [composeDetails(), notes.trim()].filter(Boolean).join("\n\n");

  const waMessage = () =>
    `Hi WILD! Custom trip request:\nName: ${name}\nDestination: ${destination || "-"}\nGroup size: ${group}\n${composeDetails()}${notes.trim() ? `\nNotes: ${notes.trim()}` : ""}`;

  const validate = (): Errors => {
    const e: Errors = {};
    if (!dest) e.dest = "ct.errDest";
    else if (dest === OTHER && other.trim().length < 2) e.other = "ct.errOther";
    if (length === CUSTOM && !lengthCustom.trim()) e.len = "ct.errLen";
    if (pickup === OTHER && pickupOther.trim().length < 2) e.pickup = "ct.errPickup";
    if (name.trim().length < 2) e.name = "ct.errName";
    if (phone.replace(/\D/g, "").length < 10) e.phone = "ct.errPhone";
    return e;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    setOffline(false);
    if (Object.keys(found).length) {
      // Move focus to the first problem so keyboard & screen-reader users land on it.
      const first = (["dest", "other", "len", "pickup", "name", "phone"] as const).find((k) => found[k]);
      formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus();
      return;
    }
    setSubmitting(true);
    wait.start("request");
    try {
      const res = await fetch("/api/custom-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_name: name, customer_phone: phone, destination, group_size: group, notes: fullNotes() }),
      });
      if (res.status === 401) {
        // Signed out in another tab: sign in again, then come back here.
        router.push(`/login?mode=signup&reason=custom&next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!res.ok) throw new Error();
      setDone(true);
    } catch {
      // Graceful degradation: never lose the visitor's request.
      setOffline(true);
    } finally {
      wait.stop();
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setDone(false);
    setDest(null);
    setOther("");
    setStartDate("");
    setLength(null);
    setLengthCustom("");
    setPickupOther("");
    setFlexible(false);
    setGroup(10);
    setNotes("");
  };

  const errorCount = Object.keys(errors).length;

  return (
    <div className="ct">
      <form ref={formRef} className="ct-form" onSubmit={onSubmit} noValidate>
        {/* 1. Destination */}
        <fieldset>
          <legend>
            <span className="ct-num">1</span> {t("ct.step1")}
          </legend>
          <div className="dest-grid" role="radiogroup" aria-label={t("custom.destination")} aria-invalid={!!errors.dest} aria-describedby={errors.dest ? "err-dest" : undefined}>
            {DESTINATIONS.map((d, i) => (
              <button
                key={d.name}
                type="button"
                role="radio"
                aria-checked={dest === d.name}
                data-field={i === 0 ? "dest" : undefined}
                className={`dest-card${dest === d.name ? " on" : ""}`}
                onClick={() => {
                  setDest(d.name);
                  setErrors((x) => ({ ...x, dest: undefined, other: undefined }));
                }}
              >
                <img src={d.photo} alt="" loading="lazy" />
                <span>{d.name}</span>
                {dest === d.name ? (
                  <i className="dest-check" aria-hidden>
                    <Check />
                  </i>
                ) : null}
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={dest === OTHER}
              className={`dest-card dest-other${dest === OTHER ? " on" : ""}`}
              onClick={() => {
                setDest(OTHER);
                setErrors((x) => ({ ...x, dest: undefined }));
              }}
            >
              <span className="dest-plus" aria-hidden>
                <Plus />
              </span>
              <span>{t("ct.other")}</span>
              {dest === OTHER ? (
                <i className="dest-check" aria-hidden>
                  <Check />
                </i>
              ) : null}
            </button>
          </div>
          <FieldError id="err-dest" msg={errors.dest} />
          {dest === OTHER ? (
            <div className="ct-field">
              <input
                data-field="other"
                value={other}
                onChange={(e) => setOther(e.target.value)}
                placeholder={t("ct.otherPh")}
                aria-label={t("ct.other")}
                aria-invalid={!!errors.other}
                aria-describedby={errors.other ? "err-other" : undefined}
                maxLength={100}
                autoFocus
              />
              <FieldError id="err-other" msg={errors.other} />
            </div>
          ) : null}
        </fieldset>

        {/* 2. Dates & group */}
        <fieldset>
          <legend>
            <span className="ct-num">2</span> {t("ct.step2")}
          </legend>
          <div className="ct-row">
            <div className="ct-field">
              <label htmlFor="ct-start">
                {t("ct.startDate")} <small>({t("ct.optional")})</small>
              </label>
              <input id="ct-start" type="date" min={todayISO()} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <label className="ct-check">
                <input type="checkbox" checked={flexible} onChange={(e) => setFlexible(e.target.checked)} />
                {t("ct.flexible")}
              </label>
            </div>
            <div className="ct-field">
              <span className="ct-label" id="ct-len">
                {t("ct.length")}
              </span>
              <div className="seg seg-wrap" role="radiogroup" aria-labelledby="ct-len">
                {LENGTHS.map((l) => (
                  <button
                    key={l.value}
                    type="button"
                    role="radio"
                    aria-checked={length === l.value}
                    aria-controls={l.value === CUSTOM && length === CUSTOM ? "ct-len-custom" : undefined}
                    onClick={() => {
                      setLength(length === l.value ? null : l.value);
                      setErrors((x) => ({ ...x, len: undefined }));
                    }}
                  >
                    {t(l.key)}
                  </button>
                ))}
              </div>
              {length === CUSTOM ? (
                <div className="ct-reveal">
                  <label htmlFor="ct-len-custom">{t("ct.lenCustomLabel")}</label>
                  <input
                    id="ct-len-custom"
                    data-field="len"
                    value={lengthCustom}
                    onChange={(e) => setLengthCustom(e.target.value)}
                    placeholder={t("ct.lenCustomPh")}
                    maxLength={60}
                    autoFocus
                    aria-invalid={!!errors.len}
                    aria-describedby={errors.len ? "err-len" : undefined}
                  />
                  <FieldError id="err-len" msg={errors.len} />
                </div>
              ) : null}
            </div>
          </div>

          <div className="ct-row">
            <div className="ct-field">
              <label htmlFor="ct-group">{t("custom.group")}</label>
              <div className="stepper">
                <button type="button" onClick={() => setGroup((g) => Math.max(MIN_GROUP, g - 1))} disabled={group <= MIN_GROUP} aria-label={t("ct.decrease")}>
                  <Minus aria-hidden />
                </button>
                <input
                  id="ct-group"
                  type="number"
                  inputMode="numeric"
                  min={MIN_GROUP}
                  max={MAX_GROUP}
                  value={group}
                  onChange={(e) => setGroup(Number(e.target.value) || MIN_GROUP)}
                  onBlur={() => setGroup((g) => Math.min(MAX_GROUP, Math.max(MIN_GROUP, Math.round(g))))}
                  aria-describedby="ct-group-hint"
                />
                <button type="button" onClick={() => setGroup((g) => Math.min(MAX_GROUP, g + 1))} disabled={group >= MAX_GROUP} aria-label={t("ct.increase")}>
                  <Plus aria-hidden />
                </button>
              </div>
              <small id="ct-group-hint" className="ct-hint">
                {t("ct.groupHint")}
              </small>
            </div>
            <div className="ct-field">
              <span className="ct-label" id="ct-pickup">
                {t("ct.pickup")}
              </span>
              <div className="seg seg-wrap" role="radiogroup" aria-labelledby="ct-pickup">
                {CITIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={pickup === c}
                    aria-controls={c === OTHER && pickup === OTHER ? "ct-pickup-other" : undefined}
                    onClick={() => {
                      setPickup(c);
                      setErrors((x) => ({ ...x, pickup: undefined }));
                    }}
                  >
                    {c === OTHER ? t("ct.pickupOther") : c}
                  </button>
                ))}
              </div>
              {pickup === OTHER ? (
                <div className="ct-reveal">
                  <label htmlFor="ct-pickup-other">{t("ct.pickupOtherLabel")}</label>
                  <input
                    id="ct-pickup-other"
                    data-field="pickup"
                    value={pickupOther}
                    onChange={(e) => setPickupOther(e.target.value)}
                    placeholder={t("ct.pickupOtherPh")}
                    maxLength={60}
                    autoComplete="address-level2"
                    autoFocus
                    aria-invalid={!!errors.pickup}
                    aria-describedby={errors.pickup ? "err-pickup" : undefined}
                  />
                  <FieldError id="err-pickup" msg={errors.pickup} />
                </div>
              ) : null}
            </div>
          </div>
        </fieldset>

        {/* 3. Contact */}
        <fieldset>
          <legend>
            <span className="ct-num">3</span> {t("ct.step3")}
          </legend>
          <div className="ct-row">
            <div className="ct-field">
              <label htmlFor="ct-name">{t("custom.name")}</label>
              <input
                id="ct-name"
                data-field="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => name && setErrors((x) => ({ ...x, name: name.trim().length < 2 ? "ct.errName" : undefined }))}
                placeholder={t("ct.namePh")}
                autoComplete="name"
                maxLength={120}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "err-name" : undefined}
              />
              <FieldError id="err-name" msg={errors.name} />
            </div>
            <div className="ct-field">
              <label htmlFor="ct-phone">{t("custom.phone")}</label>
              <input
                id="ct-phone"
                data-field="phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onBlur={() => phone && setErrors((x) => ({ ...x, phone: phone.replace(/\D/g, "").length < 10 ? "ct.errPhone" : undefined }))}
                placeholder={t("ct.phonePh")}
                autoComplete="tel"
                maxLength={20}
                aria-invalid={!!errors.phone}
                aria-describedby={errors.phone ? "err-phone" : "ct-phone-hint"}
              />
              {errors.phone ? (
                <FieldError id="err-phone" msg={errors.phone} />
              ) : (
                <small id="ct-phone-hint" className="ct-hint">
                  {t("ct.phoneHint")}
                </small>
              )}
            </div>
          </div>
        </fieldset>

        {/* 4. Notes */}
        <fieldset>
          <legend>
            <span className="ct-num">4</span> {t("ct.step4")} <small>({t("ct.optional")})</small>
          </legend>
          <textarea id="ct-notes" aria-label={t("custom.notes")} rows={4} maxLength={1500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("ct.notesPh")} />
        </fieldset>

        {errorCount ? (
          <p className="err" role="alert">
            {t("ct.errSummary")}
          </p>
        ) : null}
        {offline ? (
          <div className="note" role="alert">
            {t("ct.offline")}
            <div style={{ marginTop: 10 }}>
              <a className="btn" href={whatsappLink(SITE.whatsappNumber, waMessage())} target="_blank" rel="noopener noreferrer">
                <MessageCircle width={18} height={18} aria-hidden /> {t("ct.sendWhatsapp")}
              </a>
            </div>
          </div>
        ) : null}

        <button className="btn ct-submit" type="submit" disabled={submitting}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          {t("custom.submit")}
        </button>
        <p className="ct-hint ct-center">{t("ct.submitNote")}</p>
      </form>

      {/* Side panel: live summary + what happens next */}
      <aside className="ct-side">
        <SideCard title={t("ct.summary")}>
          <dl className="ct-sum">
            <SumRow label={t("ct.sumDest")} value={destination || null} />
            <SumRow
              label={t("ct.sumWhen")}
              value={startDate ? `${formatShortDate(startDate, locale)}${flexible ? ` (${t("ct.flexibleShort")})` : ""}` : flexible ? t("ct.flexibleShort") : null}
            />
            <SumRow label={t("ct.sumLength")} value={lengthShown} />
            <SumRow label={t("ct.sumGroup")} value={t("ct.people", { n: group })} />
            <SumRow label={t("ct.sumPickup")} value={pickupShown} />
          </dl>
        </SideCard>

        <SideCard title={t("ct.how")}>
          <ol className="ct-how">
            <li>{t("ct.how1")}</li>
            <li>{t("ct.how2")}</li>
            <li>{t("ct.how3")}</li>
          </ol>
        </SideCard>

        <SideCard title={t("ct.chat")}>
          <a className="btn g ct-wa" href={whatsappLink(SITE.whatsappNumber, "Hi WILD! I'd like to plan a custom trip.")} target="_blank" rel="noopener noreferrer">
            <MessageCircle width={18} height={18} aria-hidden /> {t("ct.chatBtn")}
          </a>
        </SideCard>
      </aside>

      <Dialog open={done} onClose={resetForm} className="dg" labelledBy="customDone">
        <div className="dl" style={{ paddingTop: 26 }}>
          <h2 id="customDone">{t("custom.doneTitle")}</h2>
          <p className="meta">{t("custom.doneMsg")}</p>
          <dl className="ct-sum">
            <SumRow label={t("ct.sumDest")} value={destination} />
            <SumRow label={t("ct.sumGroup")} value={t("ct.people", { n: group })} />
          </dl>
          <p className="dash-help">{t("ct.trackNote")}</p>
          <div className="acts">
            <button className="btn g" type="button" onClick={resetForm}>
              {t("common.close")}
            </button>
            <Link className="btn" href="/account?view=custom">
              {t("ct.track")}
            </Link>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function FieldError({ id, msg }: { id: string; msg?: DictKey }) {
  const { t } = useLocale();
  if (!msg) return null;
  return (
    <p id={id} className="field-err">
      {t(msg)}
    </p>
  );
}

function SideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="ct-card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function SumRow({ label, value }: { label: string; value: string | null }) {
  const { t } = useLocale();
  return (
    <>
      <dt>{label}</dt>
      <dd className={value ? undefined : "empty"}>{value ?? t("ct.notChosen")}</dd>
    </>
  );
}
