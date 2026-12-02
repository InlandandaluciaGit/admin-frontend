"use client";

import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";

export type ToastTone = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
}

const TONE_STYLES: Record<
  ToastTone,
  {
    wrapper: string;
    iconBox: string;
    icon: IconName;
  }
> = {
  success: {
    wrapper: "border-success-300 bg-surface",
    iconBox: "bg-success-50 text-success-700",
    icon: "check",
  },
  error: {
    wrapper: "border-danger-300 bg-surface",
    iconBox: "bg-danger-50 text-danger-700",
    icon: "alert",
  },
  info: {
    wrapper: "border-brand-300 bg-surface",
    iconBox: "bg-brand-50 text-brand-700",
    icon: "info",
  },
};

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed top-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 sm:right-6"
    >
      {toasts.map((toast) => {
        const style = TONE_STYLES[toast.tone];
        return (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-xl transition-all",
              style.wrapper,
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                style.iconBox,
              )}
              aria-hidden="true"
            >
              <Icon name={style.icon} size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-fg">{toast.title}</p>
              {toast.message ? (
                <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">{toast.message}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-fg-subtle transition-colors hover:bg-surface-muted hover:text-fg"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
