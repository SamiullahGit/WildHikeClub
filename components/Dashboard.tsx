"use client";

import {
  CalendarCheck, CalendarClock, CheckCircle2, ChevronsLeft, ChevronsRight, Clock, Compass, LayoutDashboard,
  ListChecks, LogOut, Menu, MessageCircle, ShieldCheck, UserRound, Wallet, X, XCircle, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CANCEL_TIERS, cancelTier, daysToDeparture, pakistanToday, refundFor, type CancelTierId } from "@/lib/cancellation";
import { SITE, whatsappLink } from "@/lib/config";
import { formatPkr } from "@/lib/currency";
import { daysBetween, formatDate, todayISO, tripEnd } from "@/lib/dates";
import type { DictKey } from "@/lib/i18n";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Booking, PaymentStatus, Profile, Trip } from "@/lib/types";
import { useOpenAccessibilityPanel } from "./AccessibilityPanel";
import { Dialog } from "./Dialog";
import { useWait } from "./WaitOverlay";
import { UniversalAccessIcon } from "./UniversalAccessIcon";
import { StatusBadge } from "./admin/StatusBadge";
import { useLocale } from "./LocaleProvider";
import { useToast } from "./Toast";
import { useOpenTrip } from "./TripModalProvider";
import { useContentTranslation } from "./ContentTranslation";
import { useOpenQuiz } from "./TripQuiz";
import { useProfile, useSignOut } from "./useProfile";
import { WeatherLine } from "./Weather";

type MyBooking = Booking & { trips: Trip | null };
type Tab = "upcoming" | "past" | "all";
type View = "overview" | "bookings" | "profile";
const VIEWS: View[] = ["overview", "bookings", "profile"];

const STATUS_HELP: Record<PaymentStatus, DictKey> = {
  pending_verification: "dash.statusPending",
  approved: "dash.statusApproved",
  rejected: "dash.statusRejected",
  refunded: "dash.statusRefunded",
  cancelled: "dash.statusCancelled",
};

/** Lets any booking row report a change (e.g. a cancellation) back to the dashboard's list. */
const BookingChanged = createContext<(b: Booking) => void>(() => undefined);

/**
 * Show "Cancel booking" on pending/approved bookings up to and including the
 * departure day. On the day itself the dialog explains that online
 * cancellation has closed (same rules as cancel_my_booking()).
 */
function showCancel(b: MyBooking, today: string) {
  if (b.payment_status !== "pending_verification" && b.payment_status !== "approved") return false;
  const start = b.trips?.start_date;
  return !start || start >= today;
}

const TIER_LABEL: Record<CancelTierId, { when: DictKey; out: DictKey }> = {
  full: { when: "dash.tier5", out: "dash.tierFull" },
  "75": { when: "dash.tier2", out: "dash.tier75" },
  "50": { when: "dash.tier1", out: "dash.tier50" },
  none: { when: "dash.tier0", out: "dash.tierNone" },
};

const COLLAPSE_KEY = "wild-dash-collapsed";

/** A booking is "upcoming" until its trip's last day has passed. */
function isUpcoming(b: MyBooking, today: string) {
  const t = b.trips;
  if (!t?.start_date) return true;
  return tripEnd(t.start_date, t.days) >= today;
}

/**
 * Member dashboard with a left sidebar (Overview / My bookings / Profile &
 * settings + shortcuts + a single Sign out). The current section lives in
 * the URL (?view=…) so Back works and links can point straight at it.
 */
export function Dashboard() {
  const { t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { user, profile, setProfile, loading, displayName, initials, isAdmin } = useProfile();
  const [bookings, setBookings] = useState<MyBooking[] | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  const view: View = VIEWS.includes(params.get("view") as View) ? (params.get("view") as View) : "overview";
  const go = (v: View) => {
    setDrawer(false);
    router.push(v === "overview" ? pathname : `${pathname}?view=${v}`, { scroll: false });
  };

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !c;
    });

  useEffect(() => {
    if (!user) return;
    getBrowserClient()
      ?.from("bookings")
      .select("*, trips(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .returns<MyBooking[]>()
      .then(({ data }) => setBookings(data ?? []));
  }, [user]);

  const onBookingChanged = (nb: Booking) =>
    setBookings((list) => (list ?? []).map((b) => (b.id === nb.id ? { ...b, ...nb, trips: b.trips } : b)));

  if (loading) return <DashboardSkeleton />;
  if (!user) {
    return (
      <div className="dash-empty-card">
        <p>{t("dash.needLogin")}</p>
        <Link className="btn" href="/login?next=/account">
          {t("nav.login")}
        </Link>
      </div>
    );
  }

  return (
    <div className={`dash-layout${collapsed ? " collapsed" : ""}`}>
      {/* Mobile: the sidebar hides behind a Menu button */}
      <button type="button" className="dash-menu-btn" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls="dash-side">
        <Menu aria-hidden /> {t("dash.menu")}
      </button>
      {drawer ? <div className="dash-scrim" onClick={() => setDrawer(false)} aria-hidden="true" /> : null}

      <Sidebar
        open={drawer}
        onClose={() => setDrawer(false)}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        view={view}
        go={go}
        name={displayName}
        initials={initials}
        isAdmin={isAdmin}
      />

      <BookingChanged.Provider value={onBookingChanged}>
      <div className="dash-content">
        {view === "overview" ? (
          <Overview bookings={bookings} firstName={displayName.split(/\s+/)[0]} onViewAll={() => go("bookings")} />
        ) : view === "bookings" ? (
          <BookingsView bookings={bookings} />
        ) : (
          <ProfileSettings
            userId={user.id}
            email={user.email ?? ""}
            profile={profile}
            fallbackName={displayName}
            initials={initials}
            isAdmin={isAdmin}
            since={profile?.created_at ?? user.created_at}
            onSaved={(p) => setProfile(p)}
          />
        )}
      </div>
      </BookingChanged.Provider>
    </div>
  );
}

function Sidebar({
  open, onClose, collapsed, onToggleCollapsed, view, go, name, initials, isAdmin,
}: {
  open: boolean; onClose: () => void; collapsed: boolean; onToggleCollapsed: () => void; view: View; go: (v: View) => void;
  name: string; initials: string; isAdmin: boolean;
}) {
  const { t } = useLocale();
  const signOut = useSignOut();
  const openQuiz = useOpenQuiz();
  const openA11y = useOpenAccessibilityPanel();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const nav: { v: View; icon: LucideIcon; label: DictKey }[] = [
    { v: "overview", icon: LayoutDashboard, label: "dash.overview" },
    { v: "bookings", icon: CalendarCheck, label: "nav.myBookings" },
    { v: "profile", icon: UserRound, label: "dash.settings" },
  ];

  const Item = ({ icon: Icon, label, onClick, href, external, active }: {
    icon: LucideIcon; label: string; onClick?: () => void; href?: string; external?: boolean; active?: boolean;
  }) => {
    const inner = (
      <>
        <Icon aria-hidden />
        <span className="dash-nav-label">{label}</span>
      </>
    );
    const cls = `dash-nav-item${active ? " on" : ""}`;
    if (href) {
      return external ? (
        <a className={cls} href={href} target="_blank" rel="noopener noreferrer" title={collapsed ? label : undefined}>
          {inner}
        </a>
      ) : (
        <Link className={cls} href={href} title={collapsed ? label : undefined}>
          {inner}
        </Link>
      );
    }
    return (
      <button type="button" className={cls} onClick={onClick} aria-current={active ? "page" : undefined} title={collapsed ? label : undefined}>
        {inner}
      </button>
    );
  };

  return (
    <aside id="dash-side" className={`dash-side${open ? " open" : ""}`} aria-label={t("dash.menu")}>
      <div className="dash-side-top">
        <div className="dash-side-user">
          <span className="acct-mini lg" aria-hidden="true">
            {initials}
          </span>
          <div className="dash-nav-label">
            <strong>{name}</strong>
            <span>{isAdmin ? t("auth.adminBadge") : t("auth.memberBadge")}</span>
          </div>
        </div>
        <button type="button" className="dash-collapse" onClick={onToggleCollapsed} aria-label={collapsed ? t("dash.expand") : t("dash.collapse")} title={collapsed ? t("dash.expand") : t("dash.collapse")}>
          {collapsed ? <ChevronsRight aria-hidden /> : <ChevronsLeft aria-hidden />}
        </button>
        <button type="button" className="dash-close" onClick={onClose} aria-label={t("common.close")}>
          <X aria-hidden />
        </button>
      </div>

      <nav className="dash-nav">
        {nav.map((n) => (
          <Item key={n.v} icon={n.icon} label={t(n.label)} onClick={() => go(n.v)} active={view === n.v} />
        ))}
        {isAdmin ? <Item icon={ShieldCheck} label={t("login.admin")} href="/admin" /> : null}
      </nav>

      <div className="dash-nav-sep" />
      <p className="dash-nav-heading dash-nav-label">{t("dash.shortcuts")}</p>
      <nav className="dash-nav">
        <Item icon={Compass} label={t("dash.qBrowse")} href="/hikes" />
        <Item icon={ListChecks} label={t("quiz.open")} onClick={openQuiz} />
        <Item icon={CalendarClock} label={t("custom.title")} href="/custom" />
        <Item icon={MessageCircle} label={t("dash.qHelp")} href={whatsappLink(SITE.whatsappNumber, "Hi WILD! I need help with my booking.")} external />
        <Item icon={UniversalAccessIcon as unknown as LucideIcon} label={t("a11y.open")} onClick={openA11y} />
      </nav>

      <div className="dash-side-bottom">
        <button type="button" className="dash-nav-item danger" onClick={signOut} title={collapsed ? t("login.signOut") : undefined}>
          <LogOut aria-hidden />
          <span className="dash-nav-label">{t("login.signOut")}</span>
        </button>
      </div>
    </aside>
  );
}

function Overview({ bookings, firstName, onViewAll }: { bookings: MyBooking[] | null; firstName: string; onViewAll: () => void }) {
  const { t, price } = useLocale();
  const openTrip = useOpenTrip();
  const openQuiz = useOpenQuiz();
  const today = todayISO();

  const stats = useMemo(() => {
    const list = bookings ?? [];
    const active = list.filter((b) => b.payment_status === "approved" || b.payment_status === "pending_verification");
    const upcoming = active.filter((b) => isUpcoming(b, today));
    const next = [...upcoming].sort((a, b) => (a.trips?.start_date ?? "9999").localeCompare(b.trips?.start_date ?? "9999"))[0] ?? null;
    return {
      upcoming,
      next,
      pending: list.filter((b) => b.payment_status === "pending_verification").length,
      done: list.filter((b) => b.payment_status === "approved" && !isUpcoming(b, today)).length,
      spent: list.filter((b) => b.payment_status === "approved").reduce((s, b) => s + Number(b.amount_pkr || 0), 0),
    };
  }, [bookings, today]);

  const hour = new Date().getHours();
  const greetKey: DictKey = hour < 12 ? "dash.morning" : hour < 18 ? "dash.afternoon" : "dash.evening";

  const statCards: { icon: LucideIcon; label: DictKey; value: string; tone?: "warn" }[] = [
    { icon: CalendarCheck, label: "dash.statUpcoming", value: String(stats.upcoming.length) },
    { icon: Clock, label: "dash.statPending", value: String(stats.pending), tone: stats.pending ? "warn" : undefined },
    { icon: CheckCircle2, label: "dash.statDone", value: String(stats.done) },
    { icon: Wallet, label: "dash.statSpent", value: price(stats.spent) },
  ];

  return (
    <>
      <header className="dash-head">
        <h1>{t(greetKey, { name: firstName })}</h1>
        <p>{t("dash.sub")}</p>
      </header>

      <div className="dash-stats">
        {statCards.map(({ icon: Icon, label, value, tone }) => (
          <div key={label} className={`dash-stat${tone === "warn" ? " warn" : ""}`}>
            <Icon aria-hidden />
            <b dir="ltr">{bookings === null ? "–" : value}</b>
            <span>{t(label)}</span>
          </div>
        ))}
      </div>

      <Card title={t("dash.nextTrip")}>
        {bookings === null ? (
          <div className="sk" style={{ height: 160 }} />
        ) : stats.next?.trips ? (
          <NextTrip booking={stats.next} onOpen={() => stats.next?.trips && openTrip(stats.next.trips)} />
        ) : (
          <div className="dash-none">
            <Compass aria-hidden />
            <strong>{t("dash.noNext")}</strong>
            <p>{t("dash.noNextSub")}</p>
            <div className="dash-none-acts">
              <Link className="btn" href="/hikes">
                {t("dash.qBrowse")}
              </Link>
              <button type="button" className="btn g" onClick={openQuiz}>
                {t("quiz.open")}
              </button>
            </div>
          </div>
        )}
      </Card>

      {bookings && bookings.length ? (
        <Card
          title={t("dash.recent")}
          action={
            <button type="button" className="link-btn text-link" onClick={onViewAll}>
              {t("dash.viewAll")}
            </button>
          }
        >
          <ul className="dash-bookings">
            {bookings.slice(0, 3).map((b) => (
              <BookingRow key={b.id} b={b} onOpen={() => b.trips && openTrip(b.trips)} />
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}

function BookingsView({ bookings }: { bookings: MyBooking[] | null }) {
  const { t } = useLocale();
  const openTrip = useOpenTrip();
  const [tab, setTab] = useState<Tab>("upcoming");
  const today = todayISO();
  const list = (bookings ?? []).filter((b) =>
    tab === "all"
      ? true
      : tab === "upcoming"
        ? isUpcoming(b, today) && b.payment_status !== "refunded" && b.payment_status !== "cancelled"
        : !isUpcoming(b, today) || b.payment_status === "refunded" || b.payment_status === "cancelled",
  );

  return (
    <>
      <header className="dash-head">
        <h1>{t("nav.myBookings")}</h1>
      </header>
      <Card
        action={
          <div className="seg dash-tabs" role="tablist" aria-label={t("nav.myBookings")}>
            {(["upcoming", "past", "all"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>
                {t(k === "upcoming" ? "dash.tabUpcoming" : k === "past" ? "dash.tabPast" : "dash.tabAll")}
              </button>
            ))}
          </div>
        }
      >
        {bookings === null ? (
          <div className="sk" style={{ height: 140 }} />
        ) : list.length === 0 ? (
          <p className="dash-muted">{t("dash.emptyTab")}</p>
        ) : (
          <ul className="dash-bookings">
            {list.map((b) => (
              <BookingRow key={b.id} b={b} onOpen={() => b.trips && openTrip(b.trips)} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function Card({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="dash-card">
      {title || action ? (
        <div className="dash-card-head">
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

function countdown(start: string | null, t: ReturnType<typeof useLocale>["t"]): string | null {
  if (!start) return null;
  const n = daysBetween(todayISO(), start);
  if (n < 0) return null;
  if (n === 0) return t("dash.today");
  if (n === 1) return t("dash.tomorrow");
  return t("dash.inDays", { n });
}

function NextTrip({ booking: b, onOpen }: { booking: MyBooking; onOpen: () => void }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const trip = b.trips!;
  const when = countdown(trip.start_date, t);
  return (
    <div className="dash-next">
      <div className="dash-next-img">
        {trip.image_url ? <img src={trip.image_url} alt="" /> : null}
        {when ? <span className="dash-countdown">{when}</span> : null}
      </div>
      <div className="dash-next-body">
        <StatusBadge status={b.payment_status} />
        <h3>{tr(trip.title)}</h3>
        <p className="meta">
          {tr(trip.region)} · {tr(trip.date_label)} · {b.seats_booked === 1 ? t("book.seat1") : t("book.seatsN", { n: b.seats_booked })}
        </p>
        <WeatherLine trip={trip} />
        <p className="dash-help">{t(STATUS_HELP[b.payment_status])}</p>
        <div className="dash-booking-acts">
          <button type="button" className="btn" onClick={onOpen}>
            {t("dash.viewTrip")}
          </button>
          <CancelBooking b={b} />
        </div>
      </div>
    </div>
  );
}

function BookingRow({ b, onOpen }: { b: MyBooking; onOpen: () => void }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const reason = b.payment_status === "rejected" && b.admin_notes ? b.admin_notes.replace(/^Rejected:\s*/i, "") : null;
  return (
    <li className="dash-booking">
      <div className="dash-booking-img">{b.trips?.image_url ? <img src={b.trips.image_url} alt="" loading="lazy" /> : null}</div>
      <div className="dash-booking-body">
        <div className="dash-booking-top">
          <button type="button" className="link-btn dash-booking-title" onClick={onOpen} disabled={!b.trips}>
            {tr(b.trips?.title ?? "Trip")}
          </button>
          <StatusBadge status={b.payment_status} />
        </div>
        <p className="meta">
          {tr(b.trips?.date_label)} · {b.seats_booked === 1 ? t("book.seat1") : t("book.seatsN", { n: b.seats_booked })} ·{" "}
          <span dir="ltr">{formatPkr(Number(b.amount_pkr))}</span>
        </p>
        <p className="dash-booking-code">
          {t("dash.code")}: <b dir="ltr">{b.booking_code}</b> · {t("dash.bookedOn", { date: formatDate(b.created_at) })}
        </p>
        <p className={`dash-help ${b.payment_status}`}>{t(STATUS_HELP[b.payment_status])}</p>
        {reason ? <p className="dash-reason">{t("dash.reason", { reason })}</p> : null}
        <div className="dash-booking-acts">
          <CancelBooking b={b} />
          {b.payment_status === "rejected" || b.payment_status === "pending_verification" || b.payment_status === "cancelled" ? (
            <a
              className="text-link dash-contact"
              href={whatsappLink(SITE.whatsappNumber, `Hi WILD! About my booking ${b.booking_code} (${b.trips?.title ?? ""}).`)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("dash.contact")} →
            </a>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/**
 * "Cancel booking" button + confirmation dialog. Before anything happens the
 * dialog shows the whole cancellation policy with the row that applies today
 * highlighted, and the exact amount that comes back. "Keep my booking" is the
 * safe default (H1, H3, H5). On departure day it explains why online
 * cancellation is closed and points to WhatsApp instead.
 */
function CancelBooking({ b }: { b: MyBooking }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const toast = useToast();
  const wait = useWait();
  const changed = useContext(BookingChanged);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const today = pakistanToday();
  if (!showCancel(b, today)) return null;

  const daysLeft = daysToDeparture(b.trips?.start_date, today);
  const tier = cancelTier(daysLeft);
  const closed = tier.id === "none";
  const money = refundFor(Number(b.amount_pkr), tier);
  const pkr = (n: number) => formatPkr(n);
  const titleId = `cancel-${b.id}`;
  const whenLine =
    daysLeft === null ? null : daysLeft <= 0 ? t("dash.cancelWhen0") : daysLeft === 1 ? t("dash.cancelWhen1") : t("dash.cancelWhen", { n: daysLeft });

  const confirm = async () => {
    const supabase = getBrowserClient();
    if (!supabase) return setError(true);
    setBusy(true);
    setError(false);
    wait.start({ title: t("dash.cancelWait"), steps: [t("dash.cancelStep1"), t("dash.cancelStep2")] });
    const { data, error: err } = await supabase.rpc("cancel_my_booking", { p_booking_id: b.id, p_reason: reason.trim() || null });
    wait.stop();
    setBusy(false);
    if (err || !data) {
      setError(true);
      return;
    }
    setOpen(false);
    changed(data);
    toast({ title: t("dash.cancelDone"), description: `${b.booking_code} · ${tr(b.trips?.title ?? "")}` });
  };

  return (
    <>
      <button type="button" className="btn g dash-cancel-btn" onClick={() => setOpen(true)}>
        <XCircle aria-hidden /> {t("dash.cancelBooking")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} className="dg" labelledBy={titleId}>
        <div className="dl dash-cancel">
          <h2 id={titleId}>{t("dash.cancelTitle")}</h2>
          <p className="dash-cancel-trip">
            <strong>{tr(b.trips?.title ?? "")}</strong>
            <br />
            {tr(b.trips?.date_label)} · {b.seats_booked === 1 ? t("book.seat1") : t("book.seatsN", { n: b.seats_booked })} ·{" "}
            {t("dash.code")}: <b dir="ltr">{b.booking_code}</b>
          </p>
          <section className="dash-policy" aria-labelledby={`${titleId}-policy`}>
            <h3 id={`${titleId}-policy`}>{t("dash.policyTitle")}</h3>
            {whenLine ? <p className="dash-policy-when">{whenLine}</p> : null}
            <ul>
              {CANCEL_TIERS.map((row) => {
                const here = row.id === tier.id;
                return (
                  <li key={row.id} className={`tier-${row.id}`} aria-current={here ? "true" : undefined}>
                    <span>
                      {t(TIER_LABEL[row.id].when)}
                      {here ? <span className="tier-you">{t("dash.tierYou")}</span> : null}
                    </span>
                    <span className="tier-out">{t(TIER_LABEL[row.id].out)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
          {closed ? (
            <p className="dash-cancel-refund none">{t("dash.cancelToday")}</p>
          ) : (
            <p className="dash-cancel-refund">
              {tier.refundPct === 100
                ? t("dash.cancelBackFull", { paid: pkr(money.paid) })
                : t("dash.cancelBackPart", { paid: pkr(money.paid), back: pkr(money.back), pct: tier.refundPct, fee: pkr(money.fee) })}{" "}
              {t("dash.cancelHow")}
            </p>
          )}
          {closed ? null : (
            <>
              <p className="meta">{t("dash.cancelSeats")}</p>
              <label htmlFor={`${titleId}-why`}>{t("dash.cancelReason")}</label>
              <textarea
                id={`${titleId}-why`}
                rows={2}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t("dash.cancelReasonPh")}
              />
            </>
          )}
          {error ? (
            <p className="field-err" role="alert">
              {t("dash.cancelError")}
            </p>
          ) : null}
          <div className="acts">
            <button type="button" className="btn g" onClick={() => setOpen(false)} autoFocus>
              {t("dash.cancelKeep")}
            </button>
            {closed ? (
              <a
                className="btn"
                href={whatsappLink(SITE.whatsappNumber, `Hi WILD! About my booking ${b.booking_code} (${b.trips?.title ?? ""}), which leaves today.`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle aria-hidden /> {t("dash.cancelWhatsApp")}
              </a>
            ) : (
              <button type="button" className="btn danger" onClick={confirm} disabled={busy}>
                {t("dash.cancelConfirm")}
              </button>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}

function ProfileSettings({
  userId, email, profile, fallbackName, initials, isAdmin, since, onSaved,
}: {
  userId: string; email: string; profile: Profile | null; fallbackName: string; initials: string; isAdmin: boolean; since: string;
  onSaved: (p: Profile) => void;
}) {
  const { t } = useLocale();
  const toast = useToast();
  const [name, setName] = useState(profile?.full_name ?? fallbackName);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [saving, setSaving] = useState(false);

  // Fill the form once the profile row arrives.
  useEffect(() => {
    if (profile) {
      setName(profile.full_name ?? fallbackName);
      setPhone(profile.phone ?? "");
    }
  }, [profile, fallbackName]);

  const dirty = name.trim() !== (profile?.full_name ?? fallbackName) || (phone.trim() || null) !== (profile?.phone ?? null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase || name.trim().length < 2) return;
    setSaving(true);
    const { data, error } = await supabase
      .from("profiles")
      .update({ full_name: name.trim(), phone: phone.trim() || null })
      .eq("id", userId)
      .select("*")
      .single();
    setSaving(false);
    if (error) return toast({ title: t("auth.errGeneric"), description: error.message, variant: "error" });
    onSaved(data);
    toast({ title: t("dash.saved") });
  };

  return (
    <>
      <header className="dash-head">
        <h1>{t("dash.settings")}</h1>
        <p>{t("dash.profileSub")}</p>
      </header>
      <section className="dash-card dash-settings">
        <div className="dash-profile-id">
          <span className="acct-avatar" aria-hidden="true">
            {initials}
          </span>
          <div>
            <strong>{name || fallbackName}</strong>
            <span className={`acct-badge${isAdmin ? " admin" : ""}`}>
              {isAdmin ? <ShieldCheck aria-hidden /> : null}
              {isAdmin ? t("auth.adminBadge") : t("auth.memberBadge")}
            </span>
            <span className="dash-since">{t("auth.memberSince", { date: formatDate(since) })}</span>
          </div>
        </div>

        <form className="dash-form" onSubmit={save}>
          <div className="dash-form-row">
            <label htmlFor="pf-name">{t("login.fullName")}</label>
            <input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" />
          </div>
          <div className="dash-form-row">
            <label htmlFor="pf-phone">{t("custom.phone")}</label>
            <input id="pf-phone" type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t("ct.phonePh")} autoComplete="tel" maxLength={20} />
          </div>
          <div className="dash-form-row">
            <label htmlFor="pf-email">{t("login.email")}</label>
            <input id="pf-email" type="email" dir="ltr" value={email} readOnly aria-describedby="pf-email-hint" />
            <small id="pf-email-hint" className="ct-hint">
              {t("dash.emailLocked")}
            </small>
          </div>
          <div className="dash-form-acts">
            <button
              type="button"
              className="btn g"
              disabled={!dirty || saving}
              onClick={() => {
                setName(profile?.full_name ?? fallbackName);
                setPhone(profile?.phone ?? "");
              }}
            >
              {t("dash.cancel")}
            </button>
            <button type="submit" className="btn" disabled={!dirty || saving}>
              {t("dash.save")}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="dash-layout" aria-busy="true">
      <div className="sk dash-side-sk" />
      <div className="dash-content">
        <div className="sk" style={{ height: 40, width: 320, maxWidth: "80%", marginBottom: 10 }} />
        <div className="sk" style={{ height: 16, width: 380, maxWidth: "90%", marginBottom: 26 }} />
        <div className="dash-stats">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="sk" style={{ height: 108, borderRadius: 18 }} />
          ))}
        </div>
        <div className="sk" style={{ height: 280, borderRadius: 20 }} />
      </div>
    </div>
  );
}
