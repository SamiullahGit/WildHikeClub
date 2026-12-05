"use client";

import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Variant = "success" | "error" | "info";
type ToastItem = { id: number; title: string; description?: string; variant: Variant };
type ToastInput = { title: string; description?: string; variant?: Variant };

const ToastContext = createContext<((t: ToastInput) => void) | null>(null);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    ({ title, description, variant = "success" }: ToastInput) => {
      const id = nextId++;
      setItems((xs) => [...xs.slice(-3), { id, title, description, variant }]);
      setTimeout(() => dismiss(id), variant === "error" ? 6500 : 4000);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-24 right-4 z-[100] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2"
      >
        {items.map((t) => {
          const Icon = t.variant === "success" ? CheckCircle2 : t.variant === "error" ? XCircle : Info;
          const color =
            t.variant === "success" ? "text-brand" : t.variant === "error" ? "text-[var(--danger)]" : "text-accent";
          return (
            <div
              key={t.id}
              role={t.variant === "error" ? "alert" : "status"}
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-solid border-line bg-surface p-4 text-ink shadow-[0_12px_32px_rgba(16,20,18,.18)]"
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${color}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-[15px] font-bold">{t.title}</p>
                {t.description ? <p className="m-0 mt-0.5 text-sm text-muted">{t.description}</p> : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss"
                className="grid h-7 w-7 place-items-center rounded-full bg-transparent p-0 text-muted hover:bg-bg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
