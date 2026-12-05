"use client";

import { Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { revalidatePublicSite } from "@/app/admin/actions";
import { formatPkr } from "@/lib/currency";
import { requireBrowserClient } from "@/lib/supabase/client";
import type { Trip, TripType } from "@/lib/types";
import { useToast } from "../Toast";
import { TripForm } from "./TripForm";
import { AdminModal, EmptyState, PageHeader, Tabs, btn, card } from "./ui";

export function TripsManager({ initialTrips }: { initialTrips: Trip[] }) {
  const router = useRouter();
  const toast = useToast();
  const [trips, setTrips] = useState(initialTrips);
  const [filter, setFilter] = useState<"all" | TripType>("all");
  const [editing, setEditing] = useState<Trip | null>(null);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const list = useMemo(() => trips.filter((t) => filter === "all" || t.type === filter), [trips, filter]);

  const afterChange = () => {
    router.refresh();
    revalidatePublicSite().catch(() => undefined);
  };

  const onSaved = (saved: Trip) => {
    setTrips((xs) => (xs.some((x) => x.id === saved.id) ? xs.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...xs]));
    toast({ title: editing ? "Trip updated" : "Trip created", description: saved.title });
    setEditing(null);
    setCreating(false);
    afterChange();
  };

  const togglePublish = async (t: Trip) => {
    setBusyId(t.id);
    const { data, error } = await requireBrowserClient().from("trips").update({ is_published: !t.is_published }).eq("id", t.id).select("*").single();
    setBusyId(null);
    if (error) return toast({ title: "Couldn't update trip", description: error.message, variant: "error" });
    setTrips((xs) => xs.map((x) => (x.id === t.id ? data : x)));
    toast({ title: data.is_published ? "Trip published" : "Trip unpublished", description: data.title });
    afterChange();
  };

  const remove = async (t: Trip) => {
    if (!window.confirm(`Delete "${t.title}"? This can't be undone.`)) return;
    setBusyId(t.id);
    const { error } = await requireBrowserClient().from("trips").delete().eq("id", t.id);
    setBusyId(null);
    if (error) {
      const hasBookings = error.code === "23503";
      return toast({
        title: hasBookings ? "Trip has bookings" : "Couldn't delete trip",
        description: hasBookings ? "Unpublish it instead so booking records are kept." : error.message,
        variant: "error",
      });
    }
    setTrips((xs) => xs.filter((x) => x.id !== t.id));
    toast({ title: "Trip deleted", description: t.title });
    afterChange();
  };

  const counts = { all: trips.length, hike: trips.filter((t) => t.type === "hike").length, tour: trips.filter((t) => t.type === "tour").length };

  return (
    <>
      <PageHeader
        title="Hikes & Tours"
        description="Create departures, manage seats and pricing, and control what's live."
        actions={
          <button type="button" className={btn.accent} onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New trip
          </button>
        }
      />

      <div className="mb-4">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "hike", label: "Hikes", count: counts.hike },
            { value: "tour", label: "Tours", count: counts.tour },
          ]}
        />
      </div>

      {list.length === 0 ? (
        <EmptyState>No trips yet — create your first departure.</EmptyState>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-semibold">Trip</th>
                <th className="px-4 py-3 font-semibold">Departure</th>
                <th className="px-4 py-3 font-semibold">Seats</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {list.map((t) => {
                const pct = Math.round(((t.total_seats - t.seats_left) / t.total_seats) * 100);
                return (
                  <tr key={t.id} className="border-t border-line align-middle">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-bg">
                          {t.image_url ? <img src={t.image_url} alt="" className="h-full w-full object-cover" /> : null}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold">{t.title}</div>
                          <div className="text-xs text-muted">
                            {t.type === "hike" ? "Hike" : "Tour"} · {t.region} · {t.difficulty} · {t.days === 1 ? "Day hike" : `${t.days} days`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{t.date_label}</div>
                      <div className="text-xs text-muted">{t.start_date ?? "No date"}</div>
                    </td>
                    <td className="min-w-[120px] px-4 py-3">
                      <div className="text-xs">
                        <strong>{t.seats_left}</strong> left of {t.total_seats}
                      </div>
                      <div className="bar mt-1.5">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{formatPkr(t.pkr_price)}</div>
                      {t.old_pkr_price ? <s className="text-xs text-muted">{formatPkr(t.old_pkr_price)}</s> : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${t.is_published ? "bg-emerald-600/15 text-emerald-800 dark:text-emerald-300" : "bg-slate-500/15 text-slate-700 dark:text-slate-300"}`}>
                        {t.is_published ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" className={btn.icon} title={t.is_published ? "Unpublish" : "Publish"} aria-label={t.is_published ? "Unpublish" : "Publish"} disabled={busyId === t.id} onClick={() => togglePublish(t)}>
                          {t.is_published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button type="button" className={btn.icon} title="Edit" aria-label="Edit" onClick={() => setEditing(t)}>
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" className={`${btn.icon} hover:!border-[var(--danger)] hover:!text-[var(--danger)]`} title="Delete" aria-label="Delete" disabled={busyId === t.id} onClick={() => remove(t)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal wide open={creating || editing !== null} onClose={() => { setCreating(false); setEditing(null); }} title={editing ? `Edit: ${editing.title}` : "New trip"}>
        <TripForm key={editing?.id ?? "new"} trip={editing} onSaved={onSaved} onCancel={() => { setCreating(false); setEditing(null); }} />
      </AdminModal>
    </>
  );
}
