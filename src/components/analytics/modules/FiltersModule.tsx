"use client";

import { AnalyticsCard } from "@/components/dashboard/AnalyticsCard";
import { DashboardKpiCard } from "@/components/dashboard/DashboardKpiGrid";
import { FilterInventory, STATUS_META } from "@/components/filters/FilterInventory";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useAnalytics } from "@/hooks/useAnalytics";
import { cn } from "@/lib/cn";
import type { FiltersData, RangeSelection } from "@/types/analytics";

const fullFmt = new Intl.NumberFormat("en-GB");

/** The filters module describes current state; the API ignores the range. */
const CURRENT: RangeSelection = { range: "30d" };

const icon = (d: string) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICON = {
  filter: "M22 3H2l8 9.46V19l4 2v-8.54z",
  globe: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10",
  check: "M20 6 9 17l-5-5",
  x: "M18 6 6 18M6 6l12 12",
  alert: "M12 8v5M12 16.5v.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0",
};

const STATUS_BAR = [
  { id: "working" as const, color: "bg-success-600" },
  { id: "partial" as const, color: "bg-[#2b92f0]" },
  { id: "unsupported" as const, color: "bg-danger-600" },
  { id: "review" as const, color: "bg-warning-700" },
];

function FieldCoverage({ data }: { data: FiltersData }) {
  const rows = data.completeness.filter((c) => c.id !== "gps");
  return (
    <ul className="space-y-3.5">
      {rows.map((row) => {
        const share = row.live > 0 ? row.count / row.live : 0;
        return (
          <li key={row.id}>
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="font-medium text-fg">{row.label}</span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold text-fg">{Math.round(share * 100)}%</span>
                <span className="ml-1.5 text-[11px] text-fg-muted">
                  {fullFmt.format(row.count)} of {fullFmt.format(row.live)}
                </span>
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
              <div
                className={cn("h-full rounded-full", share >= 0.8 ? "bg-[#5b42f3]" : share >= 0.4 ? "bg-[#2b92f0]" : "bg-border-strong")}
                style={{ width: `${share * 100}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function TopFeatures({ data }: { data: FiltersData }) {
  const items = data.features.slice(0, 10);
  const max = Math.max(1, ...items.map((i) => i.value));
  if (items.length === 0) {
    return <p className="py-6 text-sm text-fg-muted">No live feature counts recorded.</p>;
  }
  return (
    <ol className="space-y-2.5">
      {items.map((item) => (
        <li key={item.id} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(0,11rem)_1fr_auto]">
          <span className="truncate font-medium text-fg" title={item.label}>
            {item.label}
          </span>
          <span className="h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
            <span className="block h-full rounded-full bg-[#5b42f3]" style={{ width: `${(item.value / max) * 100}%` }} />
          </span>
          <span className="w-12 text-right font-semibold text-fg tabular-nums">{fullFmt.format(item.value)}</span>
        </li>
      ))}
    </ol>
  );
}

export function FiltersModule() {
  const filters = useAnalytics<FiltersData>("filters", CURRENT);
  const response = filters.response;
  const data = response?.data;
  const range = response?.range;
  const definitions = response?.definitions ?? {};

  const inventory = data?.inventory ?? [];
  const total = data?.summary?.total ?? inventory.length;
  const onWebsite = data?.summary?.onWebsite ?? inventory.filter((f) => f.onPublicWebsite).length;
  const applied = data?.summary?.applied ?? inventory.filter((f) => f.api === "applied").length;
  const unsupportedOrPartial =
    data?.summary?.unsupportedOrPartial ?? inventory.filter((f) => f.status === "unsupported" || f.status === "partial").length;
  const requiresReview = data?.summary?.requiresReview ?? inventory.filter((f) => f.status === "review").length;

  const findings = data?.verifiedFindings ?? [];
  const recommendations = data?.recommendations ?? [];
  const statusTotal = inventory.length || 1;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-[1.65rem]">Property Filters</h1>
          <p className="mt-1 text-sm text-fg-muted">
            Understand which search filters work end to end and where API or UI gaps exist.
          </p>
        </div>
        {data ? (
          <span className="inline-flex items-center gap-2.5 self-start rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs shadow-card sm:self-auto">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </span>
            <span>
              <span className="block font-semibold text-fg">Verified code audit</span>
              <span className="block text-fg-muted">{data.auditDate ?? "Current"}</span>
            </span>
          </span>
        ) : null}
      </div>

      {filters.error ? (
        <Alert tone="error" title="Could not load property filter audit">
          <p>{filters.error}</p>
          <Button variant="secondary" size="sm" className="mt-2" onClick={filters.retry}>
            Try again
          </Button>
        </Alert>
      ) : null}

      {filters.loading ? <GlobalLoader variant="content" /> : null}

      {data && range ? (
        <div className="flex flex-col gap-5">
          {/* 1. Single-row KPI Summary Cards */}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" aria-label="Filter audit overview">
            <li>
              <DashboardKpiCard
                id="filters-total"
                title="Total Filters Audited"
                kpi={{ id: "totalFilters", value: total }}
                range={range}
                theme="purple"
                compact
                icon={icon(ICON.filter)}
                footer="Website controls & API params"
              />
            </li>
            <li>
              <DashboardKpiCard
                id="filters-website"
                title="Available on Website"
                kpi={{ id: "websiteFilters", value: onWebsite }}
                range={range}
                theme="blue"
                compact
                icon={icon(ICON.globe)}
                footer={total > 0 ? `${Math.round((onWebsite / total) * 100)}% usable by customers` : "Current audit"}
              />
            </li>
            <li>
              <DashboardKpiCard
                id="filters-applied"
                title="Applied by API"
                kpi={{ id: "appliedFilters", value: applied }}
                range={range}
                theme="green"
                compact
                icon={icon(ICON.check)}
                footer={total > 0 ? `${Math.round((applied / total) * 100)}% modify the SQL query` : "Current audit"}
              />
            </li>
            <li>
              <DashboardKpiCard
                id="filters-unsupported"
                title="Unsupported / Partial"
                kpi={{ id: "unsupportedFilters", value: unsupportedOrPartial }}
                range={range}
                theme="rose"
                compact
                icon={icon(ICON.x)}
                footer="Sent or read without SQL filter"
              />
            </li>
            <li className="sm:col-span-2 lg:col-span-1">
              <DashboardKpiCard
                id="filters-review"
                title="Requires Review"
                kpi={{ id: "reviewFilters", value: requiresReview }}
                range={range}
                theme="amber"
                compact
                icon={icon(ICON.alert)}
                footer="Public exposure or unused APIs"
              />
            </li>
          </ul>

          {/* 2. Client Review Summary (2 balanced cards matching Lead Sources xl:col-span-6 split) */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <AnalyticsCard
              id="filter-findings"
              title="Verified audit findings"
              subtitle="Checked across FrontEnd search forms, API controller, and SQL queries"
              definition={definitions.filterInventory}
              className="xl:col-span-6"
            >
              {/* Compact status distribution strip */}
              <div className="mb-4 rounded-xl border border-border bg-surface-muted/40 p-3.5">
                <div className="flex h-2 overflow-hidden rounded-full bg-surface-muted" role="img" aria-label="Filter status distribution">
                  {STATUS_BAR.map((s) => {
                    const count = inventory.filter((f) => f.status === s.id).length;
                    if (count === 0) return null;
                    return <div key={s.id} className={s.color} style={{ width: `${(count / statusTotal) * 100}%` }} />;
                  })}
                </div>
                <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
                  {STATUS_BAR.map((s) => {
                    const count = inventory.filter((f) => f.status === s.id).length;
                    if (count === 0) return null;
                    return (
                      <li key={s.id} className="flex items-center gap-1.5">
                        <span className={cn("size-2 rounded-full", s.color)} aria-hidden="true" />
                        <span>{STATUS_META[s.id].label}:</span>
                        <strong className="text-fg tabular-nums">{count}</strong>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <ul className="space-y-2.5">
                {findings.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[13px] leading-relaxed text-fg-muted">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-success-600" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </AnalyticsCard>

            <AnalyticsCard
              id="filter-recommendations"
              title="Client recommendations"
              subtitle="Prioritised actions to align public search UI and backend API"
              className="xl:col-span-6"
            >
              <ol className="space-y-2.5">
                {recommendations.map((item, i) => (
                  <li key={item} className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted/35 p-3 text-[13px] leading-relaxed text-fg">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white tabular-nums">
                      {i + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            </AnalyticsCard>
          </div>

          {/* 3. Filter Inventory */}
          <AnalyticsCard
            id="filter-inventory"
            title="Filter inventory"
            subtitle="Search and filter every website control and API parameter"
            definition={definitions.filterInventory}
            flush
          >
            <FilterInventory items={inventory} />
          </AnalyticsCard>

          {/* 4. Live field coverage & top features */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <AnalyticsCard
              id="field-coverage"
              title="Data for potential new filters"
              badge="Current"
              badgeTone="neutral"
              subtitle="Share of live properties with each attribute populated (none are filters today)"
              definition={definitions.filterData}
              className="xl:col-span-6"
            >
              <FieldCoverage data={data} />
            </AnalyticsCard>

            <AnalyticsCard
              id="top-features"
              title="Most common features"
              badge="Current"
              badgeTone="neutral"
              subtitle="Live properties per feature (only Pool and Garage are filters today)"
              definition={definitions.filterData}
              className="xl:col-span-6"
            >
              <TopFeatures data={data} />
            </AnalyticsCard>
          </div>

          {/* 5. Buyer registered criteria (when populated in database) */}
          {data.buyerCriteria.length > 0 ? (
            <AnalyticsCard
              id="buyer-criteria"
              title="Buyer registered criteria"
              badge="Current"
              badgeTone="neutral"
              subtitle="Criteria registered by buyers in buyer_criterias (distinct from website filter usage)"
              definition={definitions.filterData}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.buyerCriteria.slice(0, 6).map((group) => (
                  <div key={group.id} className="rounded-xl border border-border bg-surface-muted/35 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[13px] font-semibold text-fg">{group.label}</p>
                      <span className="text-xs text-fg-muted tabular-nums">{fullFmt.format(group.total)} selections</span>
                    </div>
                    <ul className="mt-2.5 space-y-1.5 text-xs">
                      {group.options.slice(0, 4).map((opt) => (
                        <li key={opt.label} className="flex items-center justify-between gap-2 text-fg-muted">
                          <span className="truncate">{opt.label}</span>
                          <span className="font-semibold text-fg tabular-nums">{fullFmt.format(opt.value)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </AnalyticsCard>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
