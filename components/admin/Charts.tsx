"use client";

import { AlertTriangle, Ban, CheckCircle2, Clock, Info, RotateCcw, XCircle, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/* =====================================================================
   Dependency-free chart kit for the admin overview, following the
   dataviz method: one validated series colour per chart, thin marks
   with rounded data-ends, recessive grid, selective direct labels,
   hover + keyboard tooltips, and a Chart ⇄ Table toggle on every card.
   ===================================================================== */

export type TableSpec = { columns: string[]; rows: (string | number)[][] };

export function ChartCard({
  title, subtitle, icon: Icon, table, wide, headline, children,
}: {
  title: string; subtitle?: string; icon?: LucideIcon; table: TableSpec; wide?: boolean; headline?: ReactNode; children: ReactNode;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <section className={`viz-root viz-card${wide ? " wide" : ""}`} aria-label={title}>
      <header className="viz-head">
        <div className="viz-title">
          {Icon ? (
            <span className="viz-icon" aria-hidden="true">
              <Icon />
            </span>
          ) : null}
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
        </div>
        <div className="viz-toggle" role="tablist" aria-label={`${title} view`}>
          {(["chart", "table"] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? "on" : undefined} onClick={() => setView(v)}>
              {v === "chart" ? "Chart" : "Table"}
            </button>
          ))}
        </div>
      </header>
      {headline && view === "chart" ? <div className="viz-headline">{headline}</div> : null}
      {view === "chart" ? (
        children
      ) : (
        <div className="viz-table-wrap">
          <table className="viz-table">
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Round a max value up to a "nice" axis top (1, 2, 2.5, 5 × 10^n). */
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/* ---------------------------------------------------------------------
   Area chart — change over time
   --------------------------------------------------------------------- */
export type SeriesPoint = { key: string; label: string; value: number; tooltip: string };

export function AreaChart({ data, formatAxis, formatValue, empty }: {
  data: SeriesPoint[]; formatAxis: (v: number) => string; formatValue: (v: number) => string; empty: string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 230;
  const pad = { l: 52, r: 18, t: 28, b: 30 };
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)) * 1.08);
  const innerW = Math.max(0, width - pad.l - pad.r);
  const innerH = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (data.length > 1 ? (i * innerW) / (data.length - 1) : innerW / 2);
  const y = (v: number) => pad.t + innerH - (v / max) * innerH;
  const pts = data.map((d, i) => [x(i), y(d.value)] as const);

  // Smooth line (Catmull-Rom → Bézier), clamped so it never dips below the baseline.
  const base = pad.t + innerH;
  let line = "";
  pts.forEach(([px, py], i) => {
    if (i === 0) {
      line = `M${px},${py}`;
      return;
    }
    const [x0, y0] = pts[i - 2] ?? pts[i - 1];
    const [x1, y1] = pts[i - 1];
    const [x3, y3] = pts[i + 1] ?? [px, py];
    const c1x = x1 + (px - x0) / 6;
    const c1y = Math.min(base, y1 + (py - y0) / 6);
    const c2x = px - (x3 - x1) / 6;
    const c2y = Math.min(base, py - (y3 - y1) / 6);
    line += ` C${c1x},${c1y} ${c2x},${c2y} ${px},${py}`;
  });
  const area = pts.length ? `${line} L${pts[pts.length - 1][0]},${base} L${pts[0][0]},${base} Z` : "";
  const last = pts.length - 1;
  const active = hover ?? last;
  const hasData = data.some((d) => d.value > 0);
  const ticks = [0, max / 2, max];

  return (
    <div className="viz-area" ref={wrapRef} onMouseLeave={() => setHover(null)}>
      {width > 0 ? (
        <svg width={width} height={H} role="img" aria-label={data.map((d) => d.tooltip).join("; ")}>
          <defs>
            <linearGradient id="vizAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--series-1)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--series-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((tk) => (
            <g key={tk}>
              <line x1={pad.l} x2={width - pad.r} y1={y(tk)} y2={y(tk)} className={tk === 0 ? "viz-base" : "viz-gridline"} />
              <text x={pad.l - 10} y={y(tk) + 4} textAnchor="end" className="viz-axis">
                {formatAxis(tk)}
              </text>
            </g>
          ))}
          {data.map((d, i) => (
            <text key={d.key} x={x(i)} y={H - 8} textAnchor="middle" className={`viz-axis${i === active ? " strong" : ""}`}>
              {d.label}
            </text>
          ))}
          {hasData ? (
            <>
              <path d={area} fill="url(#vizAreaFill)" />
              <path d={line} fill="none" stroke="var(--series-1)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              {hover !== null ? <line x1={pts[active][0]} x2={pts[active][0]} y1={pad.t - 6} y2={base} className="viz-crosshair" /> : null}
              <circle cx={pts[active][0]} cy={pts[active][1]} r={6} fill="var(--surface)" stroke="var(--series-1)" strokeWidth={2.5} />
              {hover === null ? (
                <text x={pts[last][0] - 10} y={pts[last][1] - 14} textAnchor="end" className="viz-direct">
                  {formatAxis(data[last].value)}
                </text>
              ) : null}
            </>
          ) : null}
        </svg>
      ) : (
        <div style={{ height: H }} />
      )}

      {/* Hit targets wider than the marks; keyboard-focusable */}
      {width > 0
        ? data.map((d, i) => {
            const colW = data.length > 1 ? innerW / (data.length - 1) : innerW;
            return (
              <button
                key={d.key}
                type="button"
                className="viz-hit"
                style={{ left: x(i) - colW / 2, width: colW, top: 0, height: H - pad.b }}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={d.tooltip}
              />
            );
          })
        : null}

      {width > 0 && hasData && hover !== null ? (
        <div
          className={`viz-bubble${pts[active][0] > width - 140 ? " left" : ""}`}
          style={{ left: pts[active][0], top: pts[active][1] }}
          role="tooltip"
        >
          <b>{formatValue(data[active].value)}</b>
          <span>{data[active].tooltip}</span>
        </div>
      ) : null}
      {!hasData ? <p className="viz-empty">{empty}</p> : null}
    </div>
  );
}

/* ---------------------------------------------------------------------
   Donut — parts of a whole (statuses)
   --------------------------------------------------------------------- */
export type Slice = { key: string; label: string; value: number; color: string; icon: LucideIcon; detail: string };

export function Donut({ slices, centerLabel }: { slices: Slice[]; centerLabel: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 70;
  const C = 2 * Math.PI * R;
  const gap = slices.filter((s) => s.value > 0).length > 1 ? 3 : 0;
  let offset = 0;
  const active = slices.find((s) => s.key === hover);

  return (
    <div className="viz-donut" onMouseLeave={() => setHover(null)}>
      <div className="viz-donut-ring">
        <svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label={slices.map((s) => `${s.label}: ${s.value}`).join(", ")}>
          <circle cx="90" cy="90" r={R} fill="none" stroke="var(--viz-track)" strokeWidth="20" />
          {total > 0
            ? slices.map((s) => {
                if (!s.value) return null;
                const len = (s.value / total) * C;
                const el = (
                  <circle
                    key={s.key}
                    cx="90"
                    cy="90"
                    r={R}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={hover === s.key ? 26 : 20}
                    strokeDasharray={`${Math.max(0.5, len - gap)} ${C - Math.max(0.5, len - gap)}`}
                    strokeDashoffset={-offset}
                    transform="rotate(-90 90 90)"
                    style={{ transition: "stroke-width .15s ease", opacity: hover && hover !== s.key ? 0.45 : 1 }}
                  />
                );
                offset += len;
                return el;
              })
            : null}
        </svg>
        <div className="viz-donut-center" aria-hidden="true">
          <b>{active ? active.value : total}</b>
          <span>{active ? active.label : centerLabel}</span>
        </div>
      </div>
      <ul className="viz-legend">
        {slices.map((s) => {
          const Icon = s.icon;
          const p = total ? Math.round((s.value / total) * 100) : 0;
          return (
            <li key={s.key}>
              <button
                type="button"
                className={hover === s.key ? "hot" : undefined}
                onMouseEnter={() => setHover(s.key)}
                onFocus={() => setHover(s.key)}
                onBlur={() => setHover(null)}
                aria-label={`${s.label}: ${s.value} (${p}%), ${s.detail}`}
              >
                <span className="viz-swatch" style={{ background: s.color }} aria-hidden="true" />
                <Icon aria-hidden style={{ color: s.color }} />
                <span className="viz-legend-label">{s.label}</span>
                <span className="viz-legend-val">
                  <b>{s.value}</b> <small>{p}%</small>
                </span>
                <span className="viz-legend-detail">{s.detail}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------------
   Progress rows — part vs. capacity (seat fill)
   --------------------------------------------------------------------- */
export type ProgressRow = {
  key: string; label: string; sublabel?: string; value: number; max: number; valueLabel: string; tooltip: string;
  flag?: { text: string; tone: "warning" | "good" };
};

export function ProgressList({ rows, empty }: { rows: ProgressRow[]; empty: string }) {
  if (!rows.length) return <p className="viz-empty static">{empty}</p>;
  return (
    <ul className="viz-progress">
      {rows.map((r) => {
        const pct = r.max ? Math.min(100, (r.value / r.max) * 100) : 0;
        return (
          <li key={r.key} title={r.tooltip} tabIndex={0} aria-label={r.tooltip}>
            <div className="viz-progress-top">
              <span className="viz-progress-name">
                <strong>{r.label}</strong>
                {r.flag ? <span className={`viz-chip ${r.flag.tone}`}>{r.flag.tone === "warning" ? <AlertTriangle aria-hidden /> : <CheckCircle2 aria-hidden />}{r.flag.text}</span> : null}
              </span>
              <span className="viz-progress-val">{r.valueLabel}</span>
            </div>
            <div className="viz-progress-bar">
              <span style={{ width: r.value > 0 ? `max(8px, ${pct}%)` : 0 }} />
            </div>
            {r.sublabel ? <small className="viz-progress-sub">{r.sublabel}</small> : null}
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------------------------------------------------------------
   Ranked list — leaderboards (top trips, demand)
   --------------------------------------------------------------------- */
export type RankRow = { key: string; label: string; meta?: string; value: number; valueLabel: string; tooltip: string };

export function RankList({ rows, empty }: { rows: RankRow[]; empty: string }) {
  if (!rows.length) return <p className="viz-empty static">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ol className="viz-rank">
      {rows.map((r, i) => (
        <li key={r.key} title={r.tooltip} tabIndex={0} aria-label={`${i + 1}. ${r.tooltip}`}>
          <span className={`viz-rank-n${i === 0 ? " first" : ""}`} aria-hidden="true">
            {i + 1}
          </span>
          <div className="viz-rank-body">
            <div className="viz-rank-top">
              <strong>{r.label}</strong>
              <b>{r.valueLabel}</b>
            </div>
            <div className="viz-rank-bar">
              <span style={{ width: `max(6px, ${(r.value / max) * 100}%)` }} />
            </div>
            {r.meta ? <small>{r.meta}</small> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Reserved status colours (never reused for series) — always shown with icon + label. */
export const STATUS_VIZ: Record<string, { color: string; icon: LucideIcon; label: string }> = {
  approved: { color: "#0aac23", icon: CheckCircle2, label: "Approved" },
  pending_verification: { color: "#fbb315", icon: Clock, label: "Pending" },
  rejected: { color: "#dc3c3d", icon: XCircle, label: "Rejected" },
  refunded: { color: "#8a938f", icon: RotateCcw, label: "Refunded" },
  cancelled: { color: "#c2410c", icon: Ban, label: "Cancelled" },
};

export type Insight = { tone: "warning" | "good" | "info"; text: ReactNode };

/** Plain-language "what should I do?" summary derived from the data. */
export function Insights({ items }: { items: Insight[] }) {
  if (!items.length) return null;
  return (
    <section className="viz-insights" aria-label="What needs your attention">
      <div className="viz-insights-head">
        <h2>What needs your attention</h2>
        <span className="viz-count">{items.length}</span>
      </div>
      <ul>
        {items.map((it, i) => {
          const Icon = it.tone === "warning" ? AlertTriangle : it.tone === "good" ? CheckCircle2 : Info;
          return (
            <li key={i} className={`tone-${it.tone}`}>
              <span className="viz-insight-icon" aria-hidden="true">
                <Icon />
              </span>
              <span>{it.text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
