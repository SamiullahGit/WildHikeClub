"use client";

import {
  CalendarCheck, CalendarClock, Check, CheckCircle2, ChevronsLeft, ChevronsRight, Clock, Compass, LayoutDashboard,
  ListChecks, LogOut, Menu, MessageCircle, RotateCcw, ShieldCheck, UserRound, Wallet, X, XCircle, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  cancelTier, checkRefundAccount, daysToDeparture, pakistanToday, REFUND_METHODS, refundAccount, refundAccountLabel,
  refundAccountLine, refundDue, refundFor, WALLET_LABEL, type RefundAccountErrors,
} from "@/lib/cancellation";
import { SITE, whatsappLink } from "@/lib/config";
import { formatPkr } from "@/lib/currency";
import { daysBetween, formatDate, todayISO, tripEnd } from "@/lib/dates";
import type { DictKey } from "@/lib/i18n";
import { getBrowserClient } from "@/lib/supabase/client";
import type { Booking, CustomTripRequest, PaymentStatus, Profile, RefundMethod, Trip } from "@/lib/types";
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
import { RefundTiers } from "./RefundPolicy";
import { useProfile, useSignOut } from "./useProfile";
import { WeatherLine } from "./Weather";

type MyBooking = Booking & { trips: Trip | null };
type Tab = "upcoming" | "past" | "all";
type View = "overview" | "bookings" | "cancellations" | "custom" | "profile";
const VIEWS: View[] = ["overview", "bookings", "cancellations", "custom", "profile"];

const STATUS_HELP: Record<PaymentStatus, DictKey> = {
  pending_verification: "dash.statusPending",
  approved: "dash.statusApproved",
  rejected: "dash.statusRejected",
  refunded: "dash.statusRefunded",
  cancelled: "dash.statusCancelled",
};

/** Lets any booking row report a change (e.g. a cancellation) back to the dashboard's list. */
const BookingChanged = createContext<(b: Booking) => void>(() => undefined);
/** Lets a booking row switch the dashboard section (e.g. to Cancellations after cancelling). */
const GoToView = createContext<(v: View) => void>(() => undefined);

/** Cancelled and refunded bookings are the ones with a refund to follow. */
const isCancellation = (b: Booking) => b.payment_status === "cancelled" || b.payment_status === "refunded";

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
  const [requests, setRequests] = useState<CustomTripRequest[] | null>(null);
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
    // The member's custom trip requests (an error just means the table isn't linked to members yet).
    getBrowserClient()
      ?.from("custom_trip_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => setRequests(data ?? []));
  }, [user]);

  const onBookingChanged = (nb: Booking) =>
    setBookings((list) => (list ?? []).map((b) => (b.id === nb.id ? { ...b, ...nb, trips: b.trips } : b)));

  const cancellations = (bookings ?? []).filter(isCancellation);
  const refundsOpen = cancellations.filter((b) => b.payment_status === "cancelled").length;
  const customOpen = (requests ?? []).filter((r) => r.status === "new" || r.status === "quoted").length;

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
        showCancellations={cancellations.length > 0 || view === "cancellations"}
        refundsOpen={refundsOpen}
        showCustom={(requests ?? []).length > 0 || view === "custom"}
        customOpen={customOpen}
      />

      <GoToView.Provider value={go}>
      <BookingChanged.Provider value={onBookingChanged}>
      <div className="dash-content">
        {view === "overview" ? (
          <Overview bookings={bookings} firstName={displayName.split(/\s+/)[0]} onViewAll={() => go("bookings")} />
        ) : view === "bookings" ? (
          <BookingsView bookings={bookings} />
        ) : view === "cancellations" ? (
          <CancellationsView bookings={bookings} />
        ) : view === "custom" ? (
          <CustomTripsView requests={requests} />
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
      </GoToView.Provider>
    </div>
  );
}

function Sidebar({
  open, onClose, collapsed, onToggleCollapsed, view, go, name, initials, isAdmin, showCancellations, refundsOpen, showCustom, customOpen,
}: {
  open: boolean; onClose: () => void; collapsed: boolean; onToggleCollapsed: () => void; view: View; go: (v: View) => void;
  name: string; initials: string; isAdmin: boolean; showCancellations: boolean; refundsOpen: number; showCustom: boolean; customOpen: number;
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

  // "Cancellations" only appears once the member has cancelled something; the
  // badge counts refunds that are still on their way.
  const nav: { v: View; icon: LucideIcon; label: DictKey; count?: number }[] = [
    { v: "overview", icon: LayoutDashboard, label: "dash.overview" },
    { v: "bookings", icon: CalendarCheck, label: "nav.myBookings" },
    ...(showCustom ? [{ v: "custom" as View, icon: CalendarClock, label: "dash.customTrips" as DictKey, count: customOpen }] : []),
    ...(showCancellations ? [{ v: "cancellations" as View, icon: RotateCcw, label: "dash.cancellations" as DictKey, count: refundsOpen }] : []),
    { v: "profile", icon: UserRound, label: "dash.settings" },
  ];

  const Item = ({ icon: Icon, label, onClick, href, external, active, count }: {
    icon: LucideIcon; label: string; onClick?: () => void; href?: string; external?: boolean; active?: boolean; count?: number;
  }) => {
    const inner = (
      <>
        <Icon aria-hidden />
        <span className="dash-nav-label">{label}</span>
        {count ? (
          <span className="dash-nav-count">
            {count}
            <span className="sr-only"> {t("cx.inProgress")}</span>
          </span>
        ) : null}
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
          <Item key={n.v} icon={n.icon} label={t(n.label)} onClick={() => go(n.v)} active={view === n.v} count={n.count} />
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
  const go = useContext(GoToView);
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
          {isCancellation(b) ? (
            <button type="button" className="link-btn text-link dash-contact" onClick={() => go("cancellations")}>
              {t("cx.track")} →
            </button>
          ) : null}
          {b.payment_status === "rejected" || b.payment_status === "pending_verification" ? (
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
 * Cancelled bookings, each with a three-step refund timeline:
 * Cancelled → Refund in progress → Refunded. The middle step is current
 * until the admin presses "Mark refunded", which moves the member on to the
 * last step (H1 visibility of system status). Each card also shows how much
 * comes back and the account it goes to, so the member can spot a mistake.
 */
function CancellationsView({ bookings }: { bookings: MyBooking[] | null }) {
  const { t } = useLocale();
  const list = (bookings ?? [])
    .filter(isCancellation)
    .sort((a, b) => (b.cancelled_at ?? b.created_at).localeCompare(a.cancelled_at ?? a.created_at));

  return (
    <>
      <header className="dash-head">
        <h1>{t("dash.cancellations")}</h1>
        <p>{t("cx.sub")}</p>
      </header>
      {bookings === null ? (
        <div className="sk" style={{ height: 260, borderRadius: 22 }} />
      ) : list.length === 0 ? (
        <section className="dash-card">
          <p className="dash-muted">{t("cx.empty")}</p>
        </section>
      ) : (
        list.map((b) => <CancellationCard key={b.id} b={b} />)
      )}
    </>
  );
}

type StepState = "done" | "now" | "todo";
type Step = { label: string; state: StepState; sub: string | null };
const STATE_TEXT: Record<StepState, DictKey> = { done: "cx.done", now: "cx.inProgress", todo: "cx.todo" };

/** Three-step status timeline (dots + connecting line; vertical on phones). The current step is aria-current. */
function Timeline({ label, steps }: { label: string; steps: Step[] }) {
  const { t } = useLocale();
  return (
    <ol className="cx-steps" aria-label={label}>
      {steps.map((st, i) => (
        <li key={st.label} className={`cx-step ${st.state}`} aria-current={st.state === "now" ? "step" : undefined}>
          <span className="cx-dot" aria-hidden="true">
            {st.state === "done" ? <Check /> : i + 1}
          </span>
          <div className="cx-step-text">
            <strong>{st.label}</strong>
            <span className="sr-only"> ({t(STATE_TEXT[st.state])})</span>
            {st.sub ? <p>{st.sub}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * The member's custom trip requests, each with a timeline:
 * Request sent → Price quoted → Confirmed (or a "Closed" note when the team
 * archives it). It follows the status and quote the admin sets.
 */
function CustomTripsView({ requests }: { requests: CustomTripRequest[] | null }) {
  const { t } = useLocale();
  return (
    <>
      <header className="dash-head dash-head-row">
        <div>
          <h1>{t("dash.customTrips")}</h1>
          <p>{t("cr.sub")}</p>
        </div>
        <Link className="btn" href="/custom">
          <CalendarClock aria-hidden /> {t("cr.new")}
        </Link>
      </header>
      {requests === null ? (
        <div className="sk" style={{ height: 260, borderRadius: 22 }} />
      ) : requests.length === 0 ? (
        <section className="dash-card">
          <p className="dash-muted">{t("cr.empty")}</p>
        </section>
      ) : (
        requests.map((r) => <CustomTripCard key={r.id} r={r} />)
      )}
    </>
  );
}

const CUSTOM_LABEL: Record<CustomTripRequest["status"], DictKey> = {
  new: "cr.step1",
  quoted: "cr.step2",
  confirmed: "cr.step3",
  archived: "cr.closed",
};

function CustomTripCard({ r }: { r: CustomTripRequest }) {
  const { t } = useLocale();
  const quoted = r.quoted_pkr != null;
  const perPerson = quoted ? formatPkr(Number(r.quoted_pkr)) : null;
  const total = quoted ? formatPkr(Number(r.quoted_pkr) * r.group_size) : null;
  const closed = r.status === "archived";
  const confirmed = r.status === "confirmed";

  const steps: Step[] = [
    { label: t("cr.step1"), state: "done", sub: formatDate(r.created_at) },
    {
      label: t("cr.step2"),
      state: quoted || confirmed ? "done" : closed ? "todo" : "now",
      sub: perPerson ? t("cr.step2Done", { amount: perPerson }) : closed ? null : t("cr.step2Wait"),
    },
    {
      label: t("cr.step3"),
      state: confirmed ? "done" : r.status === "quoted" ? "now" : "todo",
      sub: confirmed ? t("cr.step3Done") : closed ? null : r.status === "quoted" ? t("cr.step3Wait") : t("cr.step3Todo"),
    },
  ];

  return (
    <section className="dash-card cx-card" aria-labelledby={`cr-${r.id}`}>
      <div className="cr-head">
        <div className="cx-head-text">
          <h2 id={`cr-${r.id}`}>{r.destination}</h2>
          <p className="meta">
            {t("cr.sent", { date: formatDate(r.created_at) })} · {t("ct.people", { n: r.group_size })}
          </p>
        </div>
        <span className={`cr-chip ${r.status}`}>{t(CUSTOM_LABEL[r.status])}</span>
      </div>

      {quoted ? (
        <dl className="cx-money">
          <div>
            <dt>{t("cr.quote")}</dt>
            <dd className="cx-amount" dir="ltr">{perPerson}</dd>
            <dd className="cx-small">{t("cr.perPerson")}</dd>
          </div>
          <div>
            <dt>{t("cr.total", { n: r.group_size })}</dt>
            <dd className="cx-acct" dir="ltr">{total}</dd>
          </div>
        </dl>
      ) : null}

      {closed ? (
        <p className="cr-closed" role="note">{t("cr.closedMsg")}</p>
      ) : (
        <Timeline label={t("cr.track")} steps={steps} />
      )}

      {r.notes ? (
        <details className="dash-policy">
          <summary>{t("cr.details")}</summary>
          <p className="cr-notes">{r.notes}</p>
        </details>
      ) : null}

      <a
        className="text-link dash-contact"
        href={whatsappLink(SITE.whatsappNumber, `Hi WILD! About my custom trip request: ${r.destination} for ${r.group_size} people (sent ${formatDate(r.created_at)}).`)}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("cr.talk")} →
      </a>
    </section>
  );
}

function CancellationCard({ b }: { b: MyBooking }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const openTrip = useOpenTrip();
  const refunded = b.payment_status === "refunded";
  const due = refundDue(b);
  const acct = refundAccount(b);
  const amount = due ? formatPkr(due.amount) : null;
  const sentOn = b.refunded_at ? formatDate(b.refunded_at) : null;

  const steps: { label: string; state: StepState; sub: string | null }[] = [
    { label: t("cx.step1"), state: "done", sub: b.cancelled_at ? formatDate(b.cancelled_at) : null },
    {
      label: t("cx.step2"),
      state: refunded ? "done" : "now",
      sub: refunded ? null : amount ? t("cx.step2Now", { amount }) : t("cx.amountUnknown"),
    },
    {
      label: t("cx.step3"),
      state: refunded ? "done" : "todo",
      sub: refunded ? (amount && sentOn ? t("cx.step3Done", { amount, date: sentOn }) : amount ?? sentOn) : t("cx.step3Wait"),
    },
  ];
  return (
    <section className="dash-card cx-card" aria-labelledby={`cx-${b.id}`}>
      <div className="cx-head">
        <div className="dash-booking-img">{b.trips?.image_url ? <img src={b.trips.image_url} alt="" loading="lazy" /> : null}</div>
        <div className="cx-head-text">
          <h2 id={`cx-${b.id}`}>
            <button type="button" className="link-btn dash-booking-title" onClick={() => b.trips && openTrip(b.trips)} disabled={!b.trips}>
              {tr(b.trips?.title ?? "Trip")}
            </button>
          </h2>
          <p className="meta">
            {tr(b.trips?.date_label)} · {t("dash.code")}: <b dir="ltr">{b.booking_code}</b>
          </p>
        </div>
        <StatusBadge status={b.payment_status} />
      </div>

      <dl className="cx-money">
        <div>
          <dt>{t("cx.refund")}</dt>
          <dd className="cx-amount" dir="ltr">{amount ?? "—"}</dd>
          {due && due.pct < 100 ? <dd className="cx-small">{t("dash.refundSub", { pct: due.pct, paid: formatPkr(Number(b.amount_pkr)) })}</dd> : null}
        </div>
        <div>
          <dt>{t("cx.sentTo")}</dt>
          {acct ? (
            <>
              <dd className="cx-acct">
                {refundAccountLabel(acct)} · <span dir="ltr">{acct.number}</span>
              </dd>
              <dd className="cx-small">{acct.name}</dd>
            </>
          ) : (
            <dd className="cx-small">{refunded ? "—" : t("cx.noAccount")}</dd>
          )}
        </div>
      </dl>

      <Timeline label={t("cx.track")} steps={steps} />

      {refunded ? null : (
        <a
          className="text-link dash-contact"
          href={whatsappLink(SITE.whatsappNumber, `Hi WILD! About the refund for my cancelled booking ${b.booking_code} (${b.trips?.title ?? ""}).`)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("dash.contact")} →
        </a>
      )}
    </section>
  );
}

/**
 * "Cancel booking" button + confirmation dialog, kept to the point: the one
 * thing members need is how much comes back, shown large before anything
 * happens. The full refund policy sits one click away, with today's tier
 * highlighted. The member then says where the refund should go (JazzCash,
 * Easypaisa or a bank account, with the account holder's name), checked
 * before sending so the admin isn't left chasing details. "Keep my booking"
 * is the safe default (H1, H3, H5, H8). On departure day it explains why
 * online cancellation is closed and points to WhatsApp instead.
 */
function CancelBooking({ b }: { b: MyBooking }) {
  const { t } = useLocale();
  const { tr } = useContentTranslation();
  const toast = useToast();
  const wait = useWait();
  const changed = useContext(BookingChanged);
  const go = useContext(GoToView);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState<RefundMethod>("jazzcash");
  const [bank, setBank] = useState("");
  const [accName, setAccName] = useState(b.customer_name ?? "");
  const [accNumber, setAccNumber] = useState("");
  const [tried, setTried] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const today = pakistanToday();
  if (!showCancel(b, today)) return null;

  const daysLeft = daysToDeparture(b.trips?.start_date, today);
  const tier = cancelTier(daysLeft);
  const closed = tier.id === "none";
  const money = refundFor(Number(b.amount_pkr), tier);
  const titleId = `cancel-${b.id}`;
  const whenLine =
    daysLeft === null ? null : daysLeft <= 0 ? t("dash.cancelWhen0") : daysLeft === 1 ? t("dash.cancelWhen1") : t("dash.cancelWhen", { n: daysLeft });

  const check = checkRefundAccount(method, bank, accName, accNumber);
  const errs: RefundAccountErrors = tried ? check.errors : {};
  const wallet = method !== "bank";

  const confirm = async () => {
    setTried(true);
    if (!check.ok) {
      const first = check.errors.bank ? "bank" : check.errors.name ? "name" : "number";
      document.getElementById(`${titleId}-${first}`)?.focus();
      return;
    }
    const supabase = getBrowserClient();
    if (!supabase) return setError(true);
    const acct = check.account;
    setBusy(true);
    setError(false);
    wait.start({ title: t("dash.cancelWait"), steps: [t("dash.cancelStep1"), t("dash.cancelStep2")] });
    let { data, error: err } = await supabase.rpc("cancel_my_booking", {
      p_booking_id: b.id,
      p_reason: reason.trim() || null,
      p_refund_method: acct.method,
      p_refund_bank: acct.bank,
      p_account_name: acct.name,
      p_account_number: acct.number,
    });
    // Database not updated yet (older two-argument function): still cancel, and
    // put the refund account in the note so the admin has it.
    if (err?.code === "PGRST202") {
      ({ data, error: err } = await supabase.rpc("cancel_my_booking", {
        p_booking_id: b.id,
        p_reason: `Send refund to: ${refundAccountLine(acct)}${reason.trim() ? `. ${reason.trim()}` : ""}`,
      }));
    }
    wait.stop();
    setBusy(false);
    if (err || !data) {
      setError(true);
      return;
    }
    setOpen(false);
    changed(data);
    go("cancellations");
    toast({ title: t("dash.cancelDone"), description: `${b.booking_code} · ${tr(b.trips?.title ?? "")}` });
  };

  const field = (key: "bank" | "name" | "number") =>
    errs[key]
      ? { "aria-invalid": true, "aria-describedby": `${titleId}-${key}-err` }
      : {};
  const errLine = (key: "bank" | "name" | "number", errKey: DictKey) =>
    errs[key] ? (
      <p id={`${titleId}-${key}-err`} className="field-err">
        {t(errKey)}
      </p>
    ) : null;

  return (
    <>
      <button type="button" className="btn g dash-cancel-btn" onClick={() => setOpen(true)}>
        <XCircle aria-hidden /> {t("dash.cancelBooking")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} className="dg" labelledBy={titleId}>
        <div className="dl dash-cancel">
          <h2 id={titleId}>{t("dash.cancelTitle")}</h2>
          <p className="dash-cancel-trip">
            <strong>{tr(b.trips?.title ?? "")}</strong> · {tr(b.trips?.date_label)} · <b dir="ltr">{b.booking_code}</b>
          </p>
          {closed ? (
            <div className="dash-refund none">
              <p className="dash-refund-big">{t("dash.tierNone")}</p>
              <p className="dash-refund-sub">{t("dash.cancelToday")}</p>
            </div>
          ) : (
            <div className="dash-refund">
              <p className="dash-refund-label">{t("dash.youGetBack")}</p>
              <p className="dash-refund-big">
                <span dir="ltr">{formatPkr(money.back)}</span>
              </p>
              <p className="dash-refund-sub">
                {t("dash.refundSub", { pct: tier.refundPct, paid: formatPkr(money.paid) })}
                {whenLine ? <> · {whenLine}</> : null}
              </p>
            </div>
          )}
          <details className="dash-policy">
            <summary>{t("footer.refunds")}</summary>
            <RefundTiers current={tier.id} />
          </details>
          {closed ? null : (
            <>
              <fieldset className="refund-acct">
                <legend>{t("dash.refundTo")}</legend>
                <p className="refund-acct-hint">{t("dash.refundCheck")}</p>
                <div className="refund-pick">
                  {REFUND_METHODS.map((m) => (
                    <label key={m} className={method === m ? "on" : undefined}>
                      <input type="radio" name={`${titleId}-method`} value={m} checked={method === m} onChange={() => setMethod(m)} />
                      {m === "bank" ? t("dash.mBank") : WALLET_LABEL[m]}
                    </label>
                  ))}
                </div>
                {wallet ? null : (
                  <>
                    <label htmlFor={`${titleId}-bank`}>{t("dash.bankName")}</label>
                    <input id={`${titleId}-bank`} type="text" maxLength={80} value={bank} onChange={(e) => setBank(e.target.value)} placeholder="Meezan, HBL, UBL…" {...field("bank")} />
                    {errLine("bank", "dash.errBank")}
                  </>
                )}
                <label htmlFor={`${titleId}-name`}>{t("dash.accName")}</label>
                <input id={`${titleId}-name`} type="text" maxLength={80} autoComplete="name" value={accName} onChange={(e) => setAccName(e.target.value)} {...field("name")} />
                {errLine("name", "dash.errName")}
                <label htmlFor={`${titleId}-number`}>{wallet ? t("dash.walletNo", { method: WALLET_LABEL[method as "jazzcash" | "easypaisa"] }) : t("dash.bankNo")}</label>
                <input
                  id={`${titleId}-number`}
                  type={wallet ? "tel" : "text"}
                  inputMode={wallet ? "numeric" : "text"}
                  dir="ltr"
                  maxLength={wallet ? 16 : 40}
                  autoComplete="off"
                  value={accNumber}
                  onChange={(e) => setAccNumber(e.target.value)}
                  placeholder={wallet ? "03XX XXXXXXX" : "PK00 XXXX 0000 0000 0000 0000"}
                  {...field("number")}
                />
                {errLine("number", wallet ? "dash.errWallet" : "dash.errBankNo")}
              </fieldset>
              <label htmlFor={`${titleId}-why`}>{t("dash.cancelReason")}</label>
              <input
                id={`${titleId}-why`}
                type="text"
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
