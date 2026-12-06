"use client";

import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { useWait } from "../WaitOverlay";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { requireBrowserClient } from "@/lib/supabase/client";
import { DIFFICULTIES, type Difficulty, type Trip, type TripInsert, type TripType } from "@/lib/types";
import { btn, labelCls } from "./ui";

type Props = {
  trip: Trip | null;
  onSaved: (trip: Trip) => void;
  onCancel: () => void;
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export function TripForm({ trip, onSaved, onCancel }: Props) {
  const [title, setTitle] = useState(trip?.title ?? "");
  const [slug, setSlug] = useState(trip?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(trip));
  const [type, setType] = useState<TripType>(trip?.type ?? "hike");
  const [region, setRegion] = useState(trip?.region ?? "");
  const [days, setDays] = useState(trip?.days ?? 1);
  const [difficulty, setDifficulty] = useState<Difficulty>(trip?.difficulty ?? "Easy");
  const [dateLabel, setDateLabel] = useState(trip?.date_label ?? "");
  const [startDate, setStartDate] = useState(trip?.start_date ?? "");
  const [totalSeats, setTotalSeats] = useState(trip?.total_seats ?? 16);
  const [seatsLeft, setSeatsLeft] = useState(trip?.seats_left ?? 16);
  const [price, setPrice] = useState(trip?.pkr_price ?? 0);
  const [oldPrice, setOldPrice] = useState<number | "">(trip?.old_pkr_price ?? "");
  const [imageUrl, setImageUrl] = useState(trip?.image_url ?? "");
  const [summary, setSummary] = useState(trip?.summary ?? "");
  const [itinerary, setItinerary] = useState<string[]>(trip?.itinerary.length ? trip.itinerary : [""]);
  const [includes, setIncludes] = useState<string[]>(trip?.includes ?? []);
  const [includeDraft, setIncludeDraft] = useState("");
  const [published, setPublished] = useState(trip?.is_published ?? true);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const wait = useWait();
  const [error, setError] = useState<string | null>(null);

  const onTitle = (v: string) => {
    setTitle(v);
    if (!slugTouched) setSlug(slugify(v));
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setError("Image must be JPG, PNG, WEBP or AVIF.");
    if (file.size > 8 * 1024 * 1024) return setError("Image must be under 8 MB.");
    setError(null);
    setUploading(true);
    wait.start({ title: "Uploading photo…", steps: ["Sending the image", "Preparing the preview"] });
    try {
      const supabase = requireBrowserClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `trips/${slug || "trip"}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("trip-images").upload(path, file, { contentType: file.type });
      if (upErr) throw upErr;
      setImageUrl(supabase.storage.from("trip-images").getPublicUrl(path).data.publicUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      wait.stop();
      setUploading(false);
    }
  };

  // Itinerary list builder
  const setStep = (i: number, v: string) => setItinerary((xs) => xs.map((x, j) => (j === i ? v : x)));
  const moveStep = (i: number, d: -1 | 1) =>
    setItinerary((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const next = [...xs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const removeStep = (i: number) => setItinerary((xs) => (xs.length === 1 ? [""] : xs.filter((_, j) => j !== i)));

  // Includes tag builder
  const addInclude = () => {
    const v = includeDraft.trim();
    if (v && !includes.includes(v)) setIncludes((xs) => [...xs, v]);
    setIncludeDraft("");
  };
  const onIncludeKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addInclude();
    } else if (e.key === "Backspace" && !includeDraft && includes.length) {
      setIncludes((xs) => xs.slice(0, -1));
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (seatsLeft > totalSeats) return setError("Seats left can't exceed total seats.");
    if (oldPrice !== "" && oldPrice <= price) return setError("Original price should be higher than the current price (or leave it blank).");
    if (!/^[a-z0-9-]+$/.test(slug)) return setError("Slug may only contain lowercase letters, numbers and dashes.");

    const pendingInclude = includeDraft.trim();
    const payload: TripInsert = {
      slug,
      type,
      title: title.trim(),
      region: region.trim(),
      days,
      difficulty,
      date_label: dateLabel.trim(),
      start_date: startDate || null,
      seats_left: seatsLeft,
      total_seats: totalSeats,
      pkr_price: price,
      old_pkr_price: oldPrice === "" ? null : oldPrice,
      image_url: imageUrl.trim() || null,
      summary: summary.trim(),
      itinerary: itinerary.map((s) => s.trim()).filter(Boolean),
      includes: pendingInclude && !includes.includes(pendingInclude) ? [...includes, pendingInclude] : includes,
      is_published: published,
    };

    setSaving(true);
    wait.start({ title: trip ? "Saving changes…" : "Creating trip…", steps: ["Checking the trip details", "Saving to the database", "Updating the public site"] });
    try {
      const supabase = requireBrowserClient();
      const res = trip
        ? await supabase.from("trips").update(payload).eq("id", trip.id).select("*").single()
        : await supabase.from("trips").insert(payload).select("*").single();
      if (res.error) {
        throw new Error(res.error.code === "23505" ? "Another trip already uses this slug." : res.error.message);
      }
      onSaved(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save trip.");
    } finally {
      wait.stop();
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="text-[15px]">
      <div className="grid gap-x-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="tf-title">Title</label>
          <input id="tf-title" required value={title} onChange={(e) => onTitle(e.target.value)} placeholder="Margalla Trail 5 Sunrise Ridge" />
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-slug">Slug</label>
          <input id="tf-slug" required value={slug} onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }} placeholder="trail-5-margalla" />
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-region">Region</label>
          <input id="tf-region" required value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Islamabad" />
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-type">Type</label>
          <select id="tf-type" value={type} onChange={(e) => { const t = e.target.value as TripType; setType(t); if (t === "hike") setDays(1); }}>
            <option value="hike">Hike (day trip)</option>
            <option value="tour">Tour (multi-day)</option>
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-diff">Difficulty</label>
          <select id="tf-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
            {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-days">Days</label>
          <input id="tf-days" type="number" min={1} max={30} required value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-start">Start date</label>
          <input id="tf-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="tf-datelabel">Date label (shown on cards)</label>
          <input id="tf-datelabel" required value={dateLabel} onChange={(e) => setDateLabel(e.target.value)} placeholder="Dec 12 – 16  or  This Saturday · 6:30 AM" />
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-price">Price (PKR)</label>
          <input id="tf-price" type="number" min={0} step={50} required value={price} onChange={(e) => setPrice(Number(e.target.value))} />
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-old">Original price (strike-through)</label>
          <input id="tf-old" type="number" min={0} step={50} value={oldPrice} onChange={(e) => setOldPrice(e.target.value === "" ? "" : Number(e.target.value))} placeholder="Optional" />
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-total">Total seats</label>
          <input id="tf-total" type="number" min={1} max={500} required value={totalSeats} onChange={(e) => setTotalSeats(Number(e.target.value))} />
        </div>
        <div>
          <label className={labelCls} htmlFor="tf-left">Seats remaining</label>
          <input id="tf-left" type="number" min={0} max={totalSeats} required value={seatsLeft} onChange={(e) => setSeatsLeft(Number(e.target.value))} />
        </div>
      </div>

      <label className={labelCls} htmlFor="tf-img">Cover image</label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative h-[110px] w-full shrink-0 overflow-hidden rounded-xl border border-line bg-bg sm:w-[180px]">
          {imageUrl ? <img src={imageUrl} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-sm text-muted">No image</div>}
          {uploading ? <div className="absolute inset-0 grid place-items-center bg-black/40 text-white"><Loader2 className="h-6 w-6 animate-spin" /></div> : null}
        </div>
        <div className="flex-1 space-y-2">
          <label className={`${btn.ghost} cursor-pointer`}>
            <ImagePlus className="h-4 w-4" /> Upload image
            <input type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
          </label>
          <input id="tf-img" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="…or paste an image URL" />
        </div>
      </div>

      <label className={labelCls} htmlFor="tf-summary">Summary</label>
      <textarea id="tf-summary" rows={3} required maxLength={400} value={summary} onChange={(e) => setSummary(e.target.value)} />

      <div className="mt-4 flex items-center justify-between">
        <span className="text-sm font-bold">Itinerary</span>
        <button type="button" className={btn.ghost} onClick={() => setItinerary((xs) => [...xs, ""])}>
          <Plus className="h-4 w-4" /> Add step
        </button>
      </div>
      <ol className="m-0 mt-2 list-none space-y-2 p-0">
        {itinerary.map((step, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="w-6 shrink-0 text-right text-sm font-bold text-muted">{i + 1}.</span>
            <input value={step} onChange={(e) => setStep(i, e.target.value)} placeholder={type === "tour" ? `Day ${i + 1}: …` : "06:30 AM: Meetup at trailhead"} aria-label={`Itinerary step ${i + 1}`} />
            <button type="button" className={btn.icon} onClick={() => moveStep(i, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" className={btn.icon} onClick={() => moveStep(i, 1)} disabled={i === itinerary.length - 1} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
            <button type="button" className={btn.icon} onClick={() => removeStep(i)} aria-label="Remove step"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ol>

      <label className={labelCls} htmlFor="tf-inc">What&apos;s included</label>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-line bg-surface p-2">
        {includes.map((inc) => (
          <span key={inc} className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] py-1 pl-3 pr-1 text-sm font-semibold text-brand">
            {inc}
            <button type="button" className="grid h-6 w-6 place-items-center rounded-full border-0 bg-transparent p-0 text-brand hover:bg-[color-mix(in_srgb,var(--brand)_18%,transparent)]" onClick={() => setIncludes((xs) => xs.filter((x) => x !== inc))} aria-label={`Remove ${inc}`}>
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        <input id="tf-inc" value={includeDraft} onChange={(e) => setIncludeDraft(e.target.value)} onKeyDown={onIncludeKey} onBlur={addInclude} placeholder={includes.length ? "Add another…" : "Type and press Enter, e.g. Trail Breakfast"} className="!w-auto min-w-[180px] flex-1 !border-0 !p-1.5" />
      </div>

      <label className="mt-4 flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
        Published (visible on the public site)
      </label>

      {error ? <p className="err" role="alert">{error}</p> : null}

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className={btn.ghost} onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className={btn.primary} disabled={saving || uploading}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {trip ? "Save changes" : "Create trip"}
        </button>
      </div>
    </form>
  );
}
