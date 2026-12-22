"use client";

import { ExternalLink, ImagePlus, Loader2, Plus, Star, Trash2 } from "lucide-react";
import { useWait } from "../WaitOverlay";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { revalidatePublicSite } from "@/app/admin/actions";
import { requireBrowserClient } from "@/lib/supabase/client";
import { groupByPlace } from "@/lib/gallery";
import type { GalleryItem } from "@/lib/types";
import { useToast } from "../Toast";
import { EmptyState, PageHeader, btn, card, labelCls } from "./ui";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const PUBLIC_PREFIX = "/storage/v1/object/public/trip-images/";

export function GalleryManager({ initialItems }: { initialItems: GalleryItem[] }) {
  const toast = useToast();
  const [items, setItems] = useState(initialItems);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [when, setWhen] = useState("");
  const [covering, setCovering] = useState<string | null>(null);
  const places = useMemo(() => groupByPlace(items), [items]);
  const placeRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const wait = useWait();
  const [deleting, setDeleting] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) return toast({ title: "Unsupported file", description: "Use JPG, PNG, WEBP or AVIF.", variant: "error" });
    if (f.size > 8 * 1024 * 1024) return toast({ title: "Image too large", description: "Max 8 MB.", variant: "error" });
    setFile(f);
    setUrl("");
    setPreview(URL.createObjectURL(f));
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setUrl("");
    setTitle("");
    setPlace("");
    setWhen("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file && !url.trim()) return toast({ title: "Add a photo", description: "Upload an image or paste a URL.", variant: "error" });
    const supabase = requireBrowserClient();
    setSaving(true);
    wait.start({ title: "Adding photo…", steps: file ? ["Uploading the image", "Saving it to the gallery", "Updating the public site"] : ["Saving it to the gallery", "Updating the public site"] });
    try {
      let imageUrl = url.trim();
      if (file) {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `gallery/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage.from("trip-images").upload(path, file, { contentType: file.type });
        if (error) throw error;
        imageUrl = supabase.storage.from("trip-images").getPublicUrl(path).data.publicUrl;
      }
      const { data, error } = await supabase
        .from("gallery_items")
        .insert({ title: title.trim() || place.trim(), location_label: [place.trim(), when.trim()].filter(Boolean).join(" · "), image_url: imageUrl })
        .select("*")
        .single();
      if (error) throw error;
      setItems((xs) => [data, ...xs]);
      toast({ title: "Photo added", description: place.trim() });
      reset();
      revalidatePublicSite().catch(() => undefined);
    } catch (err) {
      toast({ title: "Upload failed", description: err instanceof Error ? err.message : "Please try again.", variant: "error" });
    } finally {
      wait.stop();
      setSaving(false);
    }
  };

  const remove = async (item: GalleryItem) => {
    if (!window.confirm(`Remove "${item.title}" from the gallery?`)) return;
    const supabase = requireBrowserClient();
    setDeleting(item.id);
    const { error } = await supabase.from("gallery_items").delete().eq("id", item.id);
    if (!error) {
      // Clean up the file too when it lives in our bucket.
      const idx = item.image_url.indexOf(PUBLIC_PREFIX);
      if (idx !== -1) await supabase.storage.from("trip-images").remove([decodeURIComponent(item.image_url.slice(idx + PUBLIC_PREFIX.length))]);
    }
    setDeleting(null);
    if (error) return toast({ title: "Couldn't remove photo", description: error.message, variant: "error" });
    setItems((xs) => xs.filter((x) => x.id !== item.id));
    toast({ title: "Photo removed", description: item.title });
    revalidatePublicSite().catch(() => undefined);
  };

  /** The newest photo of a place is its cover, so making a cover just makes it the newest. */
  const makeCover = async (item: GalleryItem) => {
    const supabase = requireBrowserClient();
    setCovering(item.id);
    const created_at = new Date().toISOString();
    const { error } = await supabase.from("gallery_items").update({ created_at }).eq("id", item.id);
    setCovering(null);
    if (error) return toast({ title: "Couldn't change cover", description: error.message, variant: "error" });
    setItems((xs) => [{ ...item, created_at }, ...xs.filter((x) => x.id !== item.id)]);
    toast({ title: "Cover updated", description: item.title });
    revalidatePublicSite().catch(() => undefined);
  };

  const addToPlace = (name: string) => {
    setPlace(name);
    window.scrollTo({ top: 0, behavior: "smooth" });
    placeRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <PageHeader
        title="Gallery"
        description="Photos are grouped into albums by place. Each place shows one cover on the public gallery; visitors open it to see all its photos."
      />

      <form onSubmit={submit} className={`${card} mb-6 grid gap-5 p-5 md:grid-cols-[220px_1fr]`}>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="relative flex h-[180px] items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-bg p-0 text-muted transition hover:border-brand hover:text-brand"
        >
          {preview || url ? (
            <img src={preview ?? url} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm font-semibold">
              <ImagePlus className="h-7 w-7" /> Choose photo
            </span>
          )}
        </button>
        <input ref={fileRef} type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} tabIndex={-1} />
        <div>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <div>
              <label className={`${labelCls} !mt-0`} htmlFor="g-place">Place (album)</label>
              <input
                id="g-place"
                ref={placeRef}
                required
                list="g-places"
                value={place}
                onChange={(e) => setPlace(e.target.value.replace(/·/g, ""))}
                placeholder="Upper Hunza"
                autoComplete="off"
              />
              <datalist id="g-places">
                {places.map((p) => (
                  <option key={p.slug} value={p.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className={`${labelCls} !mt-0 max-sm:!mt-3`} htmlFor="g-when">Date (optional)</label>
              <input id="g-when" value={when} onChange={(e) => setWhen(e.target.value)} placeholder="Oct 2026" />
            </div>
          </div>
          <p className="m-0 mt-1.5 text-sm text-muted">
            Pick an existing place to add to its album, or type a new one to start a new album.
          </p>
          <label className={labelCls} htmlFor="g-title">
            Photo description <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="g-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Our group at the Trail 5 sign" aria-describedby="g-title-hint" />
          <p id="g-title-hint" className="m-0 mt-1.5 text-sm text-muted">Not shown on the photo. Screen readers read it aloud to blind visitors.</p>
          <label className={labelCls} htmlFor="g-url">…or image URL</label>
          <input id="g-url" type="url" value={url} disabled={Boolean(file)} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          <div className="mt-4 flex justify-end gap-2">
            {file || url ? (
              <button type="button" className={btn.ghost} onClick={reset} disabled={saving}>
                Clear
              </button>
            ) : null}
            <button type="submit" className={btn.primary} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Add to gallery
            </button>
          </div>
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState>No photos yet.</EmptyState>
      ) : (
        <div className="flex flex-col gap-8">
          {places.map((p) => (
            <section key={p.slug} aria-labelledby={`album-${p.slug}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 id={`album-${p.slug}`} className="m-0 text-xl">
                  {p.name}{" "}
                  <span className="text-base font-normal text-muted">
                    · {p.photos.length} {p.photos.length === 1 ? "photo" : "photos"}
                  </span>
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btn.ghost} onClick={() => addToPlace(p.name)}>
                    <Plus className="h-4 w-4" /> Add photo here
                  </button>
                  <a className={btn.ghost} href={`/gallery/${p.slug}`} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-4 w-4" /> View on site
                  </a>
                </div>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
                {p.photos.map((g, i) => (
                  <figure key={g.id} className={`${card} group relative m-0 overflow-hidden`}>
                    <img src={g.image_url} alt={g.title} loading="lazy" className="block h-[180px] w-full object-cover" />
                    {i === 0 ? (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-bi shadow-md">
                        <Star className="h-3.5 w-3.5" /> Cover
                      </span>
                    ) : null}
                    <figcaption className="px-3 py-2.5 text-sm">
                      <strong className="block truncate">{g.title}</strong>
                      <span className="block truncate text-muted">{g.location_label || "—"}</span>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {i > 0 ? (
                          <button
                            type="button"
                            className={`${btn.ghost} !min-h-[36px] !px-3 !text-xs`}
                            onClick={() => makeCover(g)}
                            disabled={covering === g.id}
                          >
                            {covering === g.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Star className="h-3.5 w-3.5" />} Make cover
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className={`${btn.danger} !min-h-[36px] !px-3 !text-xs`}
                          onClick={() => remove(g)}
                          disabled={deleting === g.id}
                          aria-label={`Delete ${g.title}`}
                        >
                          {deleting === g.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Delete
                        </button>
                      </div>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
