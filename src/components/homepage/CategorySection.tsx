import type { ReactNode } from "react";
import { InfoTip } from "@/components/dashboard/InfoTip";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import type { FeaturedEntry, HomepageItem } from "@/types/analytics";
import { CATEGORIES, type CategoryId } from "./categories";

const fullFmt = new Intl.NumberFormat("en-GB");
const euro = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
export const formatDay = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—";

interface CategorySectionProps {
  id: CategoryId;
  items: HomepageItem[];
  limit: number;
  /** Featured entries by ref, for expiry details in Exclusive Featured. */
  featuredByRef?: Map<string, FeaturedEntry>;
  rule?: string;
  notice?: ReactNode;
}

/**
 * Displays one homepage selection list in display order using the same card
 * header, typography, badge system, and hover row treatment as Lead Sources.
 */
export function CategorySection({ id, items, limit, featuredByRef, rule, notice }: CategorySectionProps) {
  const c = CATEGORIES[id];

  return (
    <section aria-labelledby={`section-${id}`} className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface shadow-card">
      <header className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", c.tile)}>{c.icon}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 id={`section-${id}`} className="text-[1rem] font-semibold text-fg">
                {c.title}
              </h2>
              {rule ? <InfoTip label={c.title} extraNote={rule} /> : null}
            </div>
            <p className="mt-0.5 text-xs text-fg-muted">
              “{c.siteName}” · {fullFmt.format(items.length)} of {fullFmt.format(limit)} slots
            </p>
          </div>
        </div>
      </header>

      {notice ? <div className="mx-5 mt-4 sm:mx-6">{notice}</div> : null}

      {items.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-fg-muted sm:px-6">No property currently qualifies for this section.</p>
      ) : (
        <ol className="mt-4 flex-1 divide-y divide-border border-t border-border">
          {items.map((item) => {
            const reduced =
              item.originalPrice && item.price && item.originalPrice > item.price
                ? (item.originalPrice - item.price) / item.originalPrice
                : null;
            const featured = featuredByRef?.get(item.ref);

            return (
              <li key={item.propertyId} className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/40 sm:px-6">
                <span
                  className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums", c.chip)}
                  aria-label={`Position ${item.position}`}
                >
                  {item.position}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-[13px] font-semibold text-fg">{item.ref}</span>
                        {item.price !== null ? (
                          <span className="text-xs font-semibold text-fg-muted tabular-nums">{euro.format(item.price)}</span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-fg-muted">
                        {item.type} · {item.area}
                      </p>
                    </div>

                    {id === "popular" ? (
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-fg tabular-nums">{fullFmt.format(item.enquiries)}</p>
                        <p className="text-[10px] font-medium text-fg-subtle uppercase">7d enq.</p>
                      </div>
                    ) : id === "exclusives" ? (
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-fg tabular-nums">{fullFmt.format(item.enquiries)}</p>
                        <p className="text-[10px] font-medium text-fg-subtle uppercase">30d enq.</p>
                      </div>
                    ) : (
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold text-fg tabular-nums">{formatDay(item.createdAt)}</p>
                        <p className="text-[10px] font-medium text-fg-subtle uppercase">Listed</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {id === "newListings" && reduced !== null ? (
                      <Badge tone="success">-{(reduced * 100).toFixed(1)}% price</Badge>
                    ) : null}
                    {id === "exclusives" && featured ? (
                      <>
                        {featured.expired ? (
                          <Badge tone="warning">Expired {formatDay(featured.expiryDate)}</Badge>
                        ) : (
                          <Badge tone="success">{featured.expiryDate ? `Until ${formatDay(featured.expiryDate)}` : "No expiry"}</Badge>
                        )}
                        {featured.sortOrder !== null ? <Badge tone="brand">Sort #{featured.sortOrder}</Badge> : null}
                      </>
                    ) : null}
                    {item.alsoIn.map((section) => (
                      <Badge key={section} tone="neutral">
                        Also in {section}
                      </Badge>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
