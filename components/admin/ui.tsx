"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Dialog } from "../Dialog";
export { formatDate } from "@/lib/dates";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 px-4 min-h-[40px] text-sm font-bold no-underline transition hover:-translate-y-px hover:shadow-[0_5px_14px_rgba(16,20,18,.14)] disabled:pointer-events-none disabled:opacity-60";

export const btn = {
  primary: `${base} border-brand bg-brand text-bi`,
  accent: `${base} border-[color-mix(in_srgb,var(--accent)_80%,#000)] bg-accent text-[#101412]`,
  ghost: `${base} border-line bg-transparent text-ink hover:border-brand`,
  danger: `${base} border-[var(--danger)] bg-transparent text-[var(--danger)]`,
  icon: "inline-grid h-9 w-9 place-items-center rounded-full border border-line bg-surface p-0 text-ink transition hover:border-brand hover:text-brand disabled:opacity-50",
};

export const card = "rounded-[20px] border border-line bg-surface";
export const labelCls = "mb-1.5 mt-3 block text-sm font-bold";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-[clamp(26px,3vw,34px)]">{title}</h1>
        {description ? <p className="m-0 mt-1.5 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-bg p-1" role="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`rounded-full border-0 px-3.5 py-1.5 text-sm font-semibold transition ${
              on ? "bg-brand text-bi shadow-[0_4px_12px_color-mix(in_srgb,var(--brand)_32%,transparent)]" : "bg-transparent text-ink hover:text-brand"
            }`}
          >
            {o.label}
            {typeof o.count === "number" ? <span className="ml-1.5 opacity-70">{o.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export function AdminModal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      labelledBy="adminModalTitle"
      className={`max-h-[92vh] ${wide ? "w-[min(820px,94vw)]" : "w-[min(560px,94vw)]"} rounded-[22px] border-0 bg-surface p-0 text-ink shadow-[0_30px_80px_rgba(0,0,0,.4)] backdrop:bg-[rgba(0,0,0,.55)]`}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
        <h2 id="adminModalTitle" className="text-xl">
          {title}
        </h2>
        <button type="button" className={btn.icon} onClick={onClose} aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="px-6 pb-6">{children}</div>
    </Dialog>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className={`${card} p-10 text-center text-muted`}>{children}</div>;
}

