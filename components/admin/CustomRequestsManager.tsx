"use client";

import { Loader2, MessageCircle, Save, Users } from "lucide-react";
import { useWait } from "../WaitOverlay";
import { useMemo, useState } from "react";
import { whatsappLink } from "@/lib/config";
import { formatPkr } from "@/lib/currency";
import { requireBrowserClient } from "@/lib/supabase/client";
import { CUSTOM_STATUSES, type CustomRequestStatus, type CustomTripRequest } from "@/lib/types";
import { useToast } from "../Toast";
import { StatusBadge } from "./StatusBadge";
import { EmptyState, PageHeader, Tabs, btn, card, formatDate } from "./ui";

type Filter = "all" | CustomRequestStatus;
const LABEL: Record<CustomRequestStatus, string> = { new: "New", quoted: "Quoted", confirmed: "Confirmed", archived: "Archived" };

export function CustomRequestsManager({ initialRequests }: { initialRequests: CustomTripRequest[] }) {
  const [requests, setRequests] = useState(initialRequests);
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: requests.length };
    requests.forEach((r) => (c[r.status] = (c[r.status] ?? 0) + 1));
    return c;
  }, [requests]);

  const list = requests.filter((r) => (filter === "all" ? r.status !== "archived" : r.status === filter));

  return (
    <>
      <PageHeader title="Custom Trip Quotes" description="Quote group inquiries and reply on WhatsApp in one click." />
      <div className="mb-4">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all" as Filter, label: "Active", count: requests.filter((r) => r.status !== "archived").length },
            ...CUSTOM_STATUSES.map((s) => ({ value: s as Filter, label: LABEL[s], count: counts[s] ?? 0 })),
          ]}
        />
      </div>
      {list.length === 0 ? (
        <EmptyState>No requests here yet.</EmptyState>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.map((r) => (
            <RequestCard key={r.id} request={r} onSaved={(u) => setRequests((xs) => xs.map((x) => (x.id === u.id ? u : x)))} />
          ))}
        </div>
      )}
    </>
  );
}

function RequestCard({ request: r, onSaved }: { request: CustomTripRequest; onSaved: (r: CustomTripRequest) => void }) {
  const toast = useToast();
  const [quote, setQuote] = useState<number | "">(r.quoted_pkr ?? "");
  const [status, setStatus] = useState<CustomRequestStatus>(r.status);
  const [saving, setSaving] = useState(false);
  const wait = useWait();
  const dirty = quote !== (r.quoted_pkr ?? "") || status !== r.status;

  const save = async () => {
    // Entering a quote on a fresh inquiry advances it to "quoted".
    const nextStatus = status === "new" && quote !== "" && r.quoted_pkr === null ? "quoted" : status;
    setSaving(true);
    wait.start({ title: "Saving quote…", steps: ["Saving the price and status", "Updating the request list"] });
    const { data, error } = await requireBrowserClient()
      .from("custom_trip_requests")
      .update({ quoted_pkr: quote === "" ? null : quote, status: nextStatus })
      .eq("id", r.id)
      .select("*")
      .single();
    setSaving(false);
    wait.stop();
    if (error) return toast({ title: "Couldn't save", description: error.message, variant: "error" });
    setStatus(data.status);
    onSaved(data);
    toast({ title: "Request updated", description: `${data.customer_name} · ${LABEL[data.status]}` });
  };

  const quoteText =
    quote !== ""
      ? `Hi ${r.customer_name}! Thanks for planning a ${r.destination} trip with WILD Hike Club for ${r.group_size} people. ` +
        `Our quote is ${formatPkr(Number(quote))} per person, including transport, stays, meals and certified guides. ` +
        `Reply here to confirm dates and we'll lock it in. 🏔️`
      : `Hi ${r.customer_name}! Thanks for your ${r.destination} custom trip request with WILD Hike Club (${r.group_size} people). A few quick questions before we send your quote…`;

  return (
    <article className={`${card} flex flex-col gap-3 p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg">{r.customer_name}</h3>
          <p className="m-0 text-sm text-muted">
            {r.customer_phone} · {formatDate(r.created_at, true)}
          </p>
          {r.customer_email ? (
            <p className="m-0 text-sm">
              <a href={`mailto:${r.customer_email}`} className="break-all">{r.customer_email}</a>
              <span className="text-muted"> · member account</span>
            </p>
          ) : null}
        </div>
        <StatusBadge status={r.status} />
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-bg px-3 py-1 font-semibold">{r.destination}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-bg px-3 py-1 font-semibold">
          <Users className="h-3.5 w-3.5" /> {r.group_size} people
        </span>
      </div>
      {r.notes ? <p className="m-0 whitespace-pre-wrap rounded-xl bg-bg p-3 text-sm">{r.notes}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-muted" htmlFor={`q-${r.id}`}>
            Quote (PKR / person)
          </label>
          <input id={`q-${r.id}`} type="number" min={0} step={100} value={quote} onChange={(e) => setQuote(e.target.value === "" ? "" : Number(e.target.value))} placeholder="e.g. 18500" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-muted" htmlFor={`s-${r.id}`}>
            Status
          </label>
          <select id={`s-${r.id}`} value={status} onChange={(e) => setStatus(e.target.value as CustomRequestStatus)}>
            {CUSTOM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-1 flex flex-wrap justify-end gap-2">
        <a className={btn.ghost} href={whatsappLink(r.customer_phone, quoteText)} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-4 w-4" /> WhatsApp reply
        </a>
        <button type="button" className={btn.primary} onClick={save} disabled={!dirty || saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
        </button>
      </div>
    </article>
  );
}
