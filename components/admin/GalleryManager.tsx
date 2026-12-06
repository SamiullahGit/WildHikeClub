"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useWait } from "../WaitOverlay";
import { useRef, useState, type FormEvent } from "react";
import { revalidatePublicSite } from "@/app/admin/actions";
import { requireBrowserClient } from "@/lib/supabase/client";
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
  const [location, setLocation] = useState("");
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
    setLocation("");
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
        .insert({ title: title.trim(), location_label: location.trim(), image_url: imageUrl })
        .select("*")
        .single();
      if (error) throw error;
      setItems((xs) => [data, ...xs]);
      toast({ title: "Photo added", description: data.title });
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

  return (
    <>
      <PageHeader title="Gallery" description="Upload trail photos with captions, or remove old ones." />

      <form onSubmit={submit} className={`${card} mb-6 grid gap-5 p-5 md:grid-cols-[220px_1fr]`}>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="relative grid h-[180px] place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-line bg-bg p-0 text-muted transition hover:border-brand hover:text-brand"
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
              <label className={`${labelCls} !mt-0`} htmlFor="g-title">Title</label>
              <input id="g-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Passu Cones at First Light" />
            </div>
            <div>
              <label className={`${labelCls} !mt-0 max-sm:!mt-3`} htmlFor="g-loc">Location caption</label>
              <input id="g-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Upper Hunza · Oct 2026" />
            </div>
          </div>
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
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {items.map((g) => (
            <figure key={g.id} className={`${card} group relative m-0 overflow-hidden`}>
              <img src={g.image_url} alt={g.title} loading="lazy" className="block h-[180px] w-full object-cover" />
              <figcaption className="px-3 py-2.5 text-sm">
                <strong className="block truncate">{g.title}</strong>
                <span className="block truncate text-muted">{g.location_label || "—"}</span>
              </figcaption>
              <button
                type="button"
                onClick={() => remove(g)}
                disabled={deleting === g.id}
                aria-label={`Remove ${g.title}`}
                className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full border-0 bg-white/95 p-0 text-[#B42318] shadow-md transition hover:scale-105"
              >
                {deleting === g.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </button>
            </figure>
          ))}
        </div>
      )}
    </>
  );
}
