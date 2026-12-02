"use client";

import { useState } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/cn";
import type { FilterCategory, FilterInventoryItem, FilterStatus } from "@/types/analytics";
import { CATEGORY_LABEL, CATEGORY_ORDER, RECOMMENDATION_LABEL } from "./filterAudit";

export const STATUS_META: Record<FilterStatus, { label: string; tone: BadgeTone }> = {
  working: { label: "Working", tone: "success" },
  partial: { label: "Partially supported", tone: "brand" },
  unsupported: { label: "Unsupported", tone: "danger" },
  review: { label: "Requires review", tone: "warning" },
};

const API_LABEL: Record<FilterInventoryItem["api"], { text: string; tone: string }> = {
  applied: { text: "Applied", tone: "text-success-700" },
  ignored: { text: "Ignored", tone: "text-danger-700" },
  "unused-endpoint": { text: "Endpoint unused", tone: "text-warning-700" },
};

export function StatusPill({ status }: { status: FilterStatus }) {
  const meta = STATUS_META[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

/**
 * Searchable and filterable filter inventory styled to match SourceTable and
 * PropertiesTable across the completed analytics modules.
 */
export function FilterInventory({ items }: { items: FilterInventoryItem[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FilterCategory | "all">("all");
  const [status, setStatus] = useState<FilterStatus | "all">("all");

  const q = query.trim().toLowerCase();
  const matches = items.filter(
    (f) =>
      (category === "all" || f.category === category) &&
      (status === "all" || f.status === status) &&
      (!q ||
        [f.name, f.websiteParam ?? "", f.apiParams, f.dbMapping, f.functionality, f.publicUi ?? ""].some((text) =>
          text.toLowerCase().includes(q),
        )),
  );
  const groups = CATEGORY_ORDER.map((id) => ({ id, rows: matches.filter((f) => f.category === id) })).filter((g) => g.rows.length);

  return (
    <div className="flex flex-col">
      {/* Toolbar: Search + Status segmented tabs + Category pills */}
      <div className="flex flex-col gap-3 px-5 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-xs">
            <span className="sr-only">Search filters</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-subtle"
            >
              <path d="m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filter name or parameter"
              className="h-9 w-full rounded-lg border border-border-strong bg-surface pr-3 pl-8 text-xs text-fg placeholder:text-fg-subtle"
            />
          </label>

          <div
            role="tablist"
            aria-label="Filter by status"
            className="inline-flex flex-wrap gap-0.5 self-start rounded-lg bg-surface-muted p-0.5 text-xs font-medium"
          >
            <button
              type="button"
              role="tab"
              aria-selected={status === "all"}
              onClick={() => setStatus("all")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors",
                status === "all" ? "bg-surface text-brand-700 shadow-card" : "text-fg-muted hover:text-fg",
              )}
            >
              All status
            </button>
            {(Object.keys(STATUS_META) as FilterStatus[]).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={status === id}
                onClick={() => setStatus(id)}
                className={cn(
                  "rounded-md px-2.5 py-1 transition-colors",
                  status === id ? "bg-surface text-brand-700 shadow-card" : "text-fg-muted hover:text-fg",
                )}
              >
                {STATUS_META[id].label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter by category">
          <button
            type="button"
            role="tab"
            aria-selected={category === "all"}
            onClick={() => setCategory("all")}
            className={cn(
              "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
              category === "all" ? "bg-brand-50 text-brand-700" : "text-fg-muted hover:bg-surface-muted hover:text-fg",
            )}
          >
            All ({items.length})
          </button>
          {CATEGORY_ORDER.map((id) => {
            const count = items.filter((f) => f.category === id).length;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={category === id}
                onClick={() => setCategory(id)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  category === id ? "bg-brand-50 text-brand-700" : "text-fg-muted hover:bg-surface-muted hover:text-fg",
                )}
              >
                {CATEGORY_LABEL[id]} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          title="No matching filters"
          description="Try clearing the search query or selecting a different category or status."
          className="py-10"
        />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-sm">
            <caption className="sr-only">Property filter inventory</caption>
            <thead>
              <tr className="border-y border-border bg-surface-muted/60 text-left text-xs font-medium tracking-wide text-fg-subtle uppercase">
                <th scope="col" className="px-5 py-3 sm:px-6">
                  Filter &amp; Parameters
                </th>
                <th scope="col" className="px-3 py-3">
                  Database Mapping
                </th>
                <th scope="col" className="px-3 py-3">
                  Website / API
                </th>
                <th scope="col" className="px-3 py-3">
                  Status
                </th>
                <th scope="col" className="w-[32%] px-5 py-3 sm:px-6">
                  Observations &amp; Recommendation
                </th>
              </tr>
            </thead>
            {groups.map((group) => (
              <tbody key={group.id} className="divide-y divide-border border-b border-border">
                <tr className="bg-surface-muted/30">
                  <th scope="rowgroup" colSpan={5} className="px-5 py-2 text-left text-[11px] font-semibold tracking-wide text-fg-muted uppercase sm:px-6">
                    {CATEGORY_LABEL[group.id]} <span className="font-normal text-fg-subtle">({group.rows.length})</span>
                  </th>
                </tr>
                {group.rows.map((f) => (
                  <tr key={f.id} className="align-top transition-colors hover:bg-surface-muted/50">
                    <th scope="row" className="px-5 py-3.5 text-left font-normal sm:px-6">
                      <p className="text-[13px] font-semibold text-fg">{f.name}</p>
                      <div className="mt-1 space-y-0.5 text-[11px] text-fg-muted">
                        <p>
                          <span className="text-fg-subtle">Web:</span>{" "}
                          {f.websiteParam ? <code className="rounded bg-surface-muted px-1 py-px text-fg">{f.websiteParam}</code> : <span>—</span>}
                        </p>
                        <p>
                          <span className="text-fg-subtle">API:</span>{" "}
                          <code className="rounded bg-surface-muted px-1 py-px text-fg">{f.apiParams}</code>
                        </p>
                      </div>
                    </th>
                    <td className="px-3 py-3.5 text-xs">
                      <code className="text-[11px] leading-relaxed text-fg-muted">{f.dbMapping}</code>
                    </td>
                    <td className="px-3 py-3.5 text-xs">
                      <div className="space-y-1">
                        <p>
                          <span className="text-fg-subtle">Website: </span>
                          <span className={f.onPublicWebsite ? "font-medium text-fg" : "text-fg-subtle"}>
                            {f.onPublicWebsite ? "Displayed" : "Not displayed"}
                          </span>
                        </p>
                        {f.publicUi ? <p className="text-[11px] text-fg-muted">{f.publicUi}</p> : null}
                        <p>
                          <span className="text-fg-subtle">API: </span>
                          <span className={cn("font-semibold", API_LABEL[f.api].tone)}>{API_LABEL[f.api].text}</span>
                        </p>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusPill status={f.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs sm:px-6">
                      <p className="leading-relaxed text-fg-muted">{f.functionality}</p>
                      <p className="mt-1.5 text-fg">
                        <span className="font-semibold">{RECOMMENDATION_LABEL[f.recommendation]}:</span>{" "}
                        <span className="text-fg-muted">{f.recommendationNote}</span>
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-muted/40 px-5 py-3 text-xs text-fg-muted sm:px-6" aria-live="polite">
        <span>
          Showing <strong className="text-fg tabular-nums">{matches.length}</strong> of{" "}
          <strong className="text-fg tabular-nums">{items.length}</strong> audited filters
        </span>
        <span className="text-fg-subtle">Filter usage is not logged; statuses reflect verified code flow.</span>
      </div>
    </div>
  );
}
