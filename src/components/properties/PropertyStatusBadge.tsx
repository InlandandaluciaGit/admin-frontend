import { cn } from "@/lib/cn";

interface PropertyStatusBadgeProps {
  status: string;
  statusId?: number | null;
  className?: string;
}

const STATUS_STYLES = {
  forSale:
    "bg-gradient-to-b from-emerald-50 to-emerald-100/90 text-emerald-700 ring-emerald-500/30 shadow-[0_1px_2px_rgba(16,185,129,0.10)]",
  newProperty:
    "bg-gradient-to-b from-brand-50 to-brand-100/90 text-brand-700 ring-brand-500/30 shadow-[0_1px_2px_rgba(47,49,148,0.10)]",
  underOffer:
    "bg-gradient-to-b from-amber-50 to-amber-100/95 text-amber-800 ring-amber-500/35 shadow-[0_1px_2px_rgba(245,158,11,0.12)]",
  sold:
    "bg-gradient-to-b from-rose-50 to-rose-100/90 text-rose-700 ring-rose-500/30 shadow-[0_1px_2px_rgba(244,63,94,0.10)]",
  soldByComp:
    "bg-gradient-to-b from-orange-50 to-orange-100/90 text-orange-700 ring-orange-500/30 shadow-[0_1px_2px_rgba(245,112,47,0.10)]",
  reserved:
    "bg-gradient-to-b from-sky-50 to-sky-100/90 text-sky-700 ring-sky-500/30 shadow-[0_1px_2px_rgba(14,165,233,0.10)]",
  withdrawn:
    "bg-gradient-to-b from-slate-50 to-slate-100 text-slate-700 ring-slate-400/35 shadow-[0_1px_2px_rgba(15,23,42,0.05)]",
} as const;

function resolveStatusTone(status: string, statusId?: number | null): string {
  const normalized = status.trim().toLowerCase();

  if (statusId === 2 || normalized.includes("for sale")) return STATUS_STYLES.forSale;
  if (statusId === 3 || normalized.includes("new")) return STATUS_STYLES.newProperty;
  if (statusId === 7 || normalized.includes("offer")) return STATUS_STYLES.underOffer;
  if (statusId === 6 || normalized.includes("comp")) return STATUS_STYLES.soldByComp;
  if (statusId === 5 || normalized === "sold" || normalized.startsWith("sold")) return STATUS_STYLES.sold;
  if (normalized.includes("reserv") || normalized.includes("rent") || normalized.includes("let")) {
    return STATUS_STYLES.reserved;
  }
  return STATUS_STYLES.withdrawn;
}

/** Crisp text-only status badge with soft gradient fill and jewel-tone ring. */
export function PropertyStatusBadge({ status, statusId, className }: PropertyStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-lg px-2.5 py-1 text-[11.5px] leading-none font-semibold tracking-[0.01em] whitespace-nowrap ring-1 ring-inset",
        resolveStatusTone(status, statusId),
        className,
      )}
    >
      {status}
    </span>
  );
}
