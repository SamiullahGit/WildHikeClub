"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { refreshPlaceRatings } from "@/app/(site)/gallery/actions";
import { getBrowserClient } from "@/lib/supabase/client";
import type { PlaceRatingSummary } from "@/lib/types";
import { useLocale } from "./LocaleProvider";
import { useSessionUser } from "./useSessionUser";

function useSummaryLabel() {
  const { t } = useLocale();
  return (s: PlaceRatingSummary | undefined) =>
    !s || !s.ratings
      ? t("gallery.noRatings")
      : s.ratings === 1
        ? t("gallery.ratingOne", { avg: s.average.toFixed(1) })
        : t("gallery.rating", { avg: s.average.toFixed(1), n: s.ratings });
}

/** Small "★ 4.6 (12)" badge shown on each place's cover card. */
export function RatingBadge({ summary }: { summary?: PlaceRatingSummary }) {
  const label = useSummaryLabel()(summary);
  const has = Boolean(summary && summary.ratings);
  return (
    <span className={`rating-badge${has ? "" : " empty"}`} role="img" aria-label={label} title={label}>
      <Star className="rating-star" aria-hidden />
      {has ? (
        <>
          <b>{summary!.average.toFixed(1)}</b>
          <small>({summary!.ratings})</small>
        </>
      ) : (
        <small>{label}</small>
      )}
    </span>
  );
}

/** The summary after `user` changes their rating from `before` (null = first rating) to `stars`. */
function withRating(s: PlaceRatingSummary | undefined, slug: string, before: number | null, stars: number): PlaceRatingSummary {
  const n = s?.ratings ?? 0;
  const total = (s?.average ?? 0) * n;
  if (before !== null && n > 0) return { place_slug: slug, ratings: n, average: (total - before + stars) / n };
  return { place_slug: slug, ratings: n + 1, average: (total + stars) / (n + 1) };
}

/** "Rate this place" panel on a gallery album page. One rating per member; rating again changes it. */
export function RatePlace({ slug, name, initial }: { slug: string; name: string; initial?: PlaceRatingSummary }) {
  const { t } = useLocale();
  const summaryLabel = useSummaryLabel();
  const { user, loading } = useSessionUser();
  const [summary, setSummary] = useState(initial);
  const [mine, setMine] = useState<number | null>(null);
  const [hover, setHover] = useState(0);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const latest = useRef(0);

  useEffect(() => {
    if (!user) return setMine(null);
    let cancelled = false;
    getBrowserClient()
      ?.from("place_ratings")
      .select("stars")
      .eq("place_slug", slug)
      .eq("user_id", user.id)
      .maybeSingle()
      // Skip if the member already clicked a star while this was loading.
      .then(({ data }) => !cancelled && latest.current === 0 && setMine(data?.stars ?? null));
    return () => {
      cancelled = true;
    };
  }, [user, slug]);

  /**
   * Optimistic: the stars, the thank-you line and the average change the
   * moment the member clicks; the save happens in the background and is
   * undone (with an error message) only if it fails.
   */
  const rate = async (stars: number) => {
    const supabase = getBrowserClient();
    if (!supabase || !user) return;
    const before = { mine, summary };
    const call = ++latest.current;
    setMine(stars);
    setSummary(withRating(summary, slug, mine, stars));
    setStatus("saved");
    const { error } = await supabase
      .from("place_ratings")
      .upsert({ place_slug: slug, user_id: user.id, stars, updated_at: new Date().toISOString() }, { onConflict: "place_slug,user_id" });
    if (call !== latest.current) return; // a newer click is in charge
    if (error) {
      setMine(before.mine);
      setSummary(before.summary);
      setStatus("error");
      return;
    }
    refreshPlaceRatings(slug).catch(() => undefined);
    // Settle on the server's exact numbers (other members may have rated too).
    const { data } = await supabase.rpc("place_rating_summary");
    const row = data?.find((r) => r.place_slug === slug);
    if (row && call === latest.current) setSummary({ place_slug: slug, average: Number(row.average), ratings: Number(row.ratings) });
  };

  const shown = hover || mine || 0;

  return (
    <div className="rate-place" aria-labelledby="rate-title">
      <div className="rate-summary">
        <RatingBadge summary={summary} />
        {/* The badge already says "No ratings yet"; spell out the average only when there is one. */}
        {summary && summary.ratings > 0 ? (
          <span className="meta" aria-hidden="true">
            {summaryLabel(summary)}
          </span>
        ) : null}
      </div>
      <h2 id="rate-title" className="rate-title">
        {t("gallery.rateTitle", { place: name })}
      </h2>
      {loading ? (
        <div className="sk" style={{ height: 48, width: 260 }} aria-busy="true" />
      ) : user ? (
        <>
          <div className="rate-stars" role="group" aria-label={t("gallery.rateTitle", { place: name })} onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={n <= shown ? "on" : undefined}
                aria-label={t("gallery.rateStar", { n })}
                aria-pressed={mine === n}
                onMouseEnter={() => setHover(n)}
                onFocus={() => setHover(n)}
                onBlur={() => setHover(0)}
                onClick={() => rate(n)}
              >
                <Star aria-hidden />
              </button>
            ))}
          </div>
          <p className={`rate-msg${status === "error" ? " err" : ""}`} role="status" aria-live="polite">
            {status === "error"
              ? t("gallery.rateError")
              : status === "saved" && mine
                ? t("gallery.rateThanks", { n: mine })
                : mine
                  ? t("gallery.rateYours", { n: mine })
                  : t("gallery.rateHint")}
          </p>
        </>
      ) : (
        <Link className="btn g" href={`/login?next=${encodeURIComponent(`/gallery/${slug}`)}`}>
          <Star className="h-4 w-4" aria-hidden /> {t("gallery.rateSignIn")}
        </Link>
      )}
    </div>
  );
}
