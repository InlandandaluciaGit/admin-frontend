"use client";

import Link from "next/link";
import { useState } from "react";
import { SegmentedBar } from "@/components/charts";
import { DonutChart, type DonutSlice } from "@/components/charts/DonutChart";
import { AnalyticsCard } from "@/components/dashboard/AnalyticsCard";
import { DashboardDateDropdown } from "@/components/dashboard/DashboardDateDropdown";
import { DashboardKpiCard } from "@/components/dashboard/DashboardKpiGrid";
import { SourceComparisonChart } from "@/components/leads/SourceComparisonChart";
import { WebsiteEnquiryCard } from "@/components/leads/WebsiteEnquiryCard";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { Table, type TableColumn } from "@/components/ui/Table";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useDateRange } from "@/hooks/useDateRange";
import { cn } from "@/lib/cn";
import { rangeQuery } from "@/services/analytics.service";
import type { AnalyticsResponse, LeadsData, RangeSelection } from "@/types/analytics";
import { DefinitionsPanel } from "../DefinitionsPanel";
import { SourceTable } from "../SourceTable";
import { SourceTrends } from "../SourceTrends";

const fullFmt = new Intl.NumberFormat("en-GB");
const SOURCE_COLORS = ["#5b42f3", "#2b92f0", "#10b981", "#f59e0b", "#ec4899"] as const;

const icon = (d: string) => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICON = {
  inbox: "M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  layers: "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  globe: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10",
};

function toDonutSlices(sources: LeadsData["sources"]): DonutSlice[] {
  const active = sources.filter((s) => s.enquiries > 0);
  if (active.length <= 6) {
    return active.map((s, i) => ({
      id: s.id,
      label: s.label,
      value: s.enquiries,
      color: s.status === "unrecorded" || s.status === "unknown" ? "#94a3b8" : SOURCE_COLORS[i % SOURCE_COLORS.length],
    }));
  }
  const top = active.slice(0, 5);
  const rest = active.slice(5);
  return [
    ...top.map((s, i) => ({
      id: s.id,
      label: s.label,
      value: s.enquiries,
      color: SOURCE_COLORS[i % SOURCE_COLORS.length],
    })),
    {
      id: "__other",
      label: `Other sources (${rest.length})`,
      value: rest.reduce((sum, s) => sum + s.enquiries, 0),
      color: "#c4c9d6",
    },
  ];
}

function YearlyTable({ yearly }: { yearly: LeadsData["yearly"] }) {
  type Row = LeadsData["yearly"]["rows"][number];
  const top = yearly.rows.slice(0, 12);
  const rest = yearly.rows.slice(12);
  const rows: Row[] = rest.length
    ? [
        ...top,
        {
          id: "__other",
          label: `Other sources (${rest.length})`,
          values: yearly.years.map((_, i) => rest.reduce((sum, row) => sum + row.values[i], 0)),
          total: rest.reduce((sum, row) => sum + row.total, 0),
        },
      ]
    : top;

  const columns: TableColumn<Row>[] = [
    { id: "source", header: "Source", cell: (row) => <span className="font-medium whitespace-nowrap">{row.label}</span> },
    ...yearly.years.map((year, i) => ({
      id: String(year),
      header: year === yearly.years[0] ? `${year}*` : String(year),
      align: "right" as const,
      cell: (row: Row) => <span className="tabular-nums">{row.values[i] ? fullFmt.format(row.values[i]) : "–"}</span>,
    })),
  ];

  return (
    <div>
      <Table columns={columns} rows={rows} rowKey={(row) => row.id} caption="Routed enquiries per year and source" />
      <p className="border-t border-border bg-surface-muted/40 px-5 py-3 text-xs text-fg-muted">
        Totals: {yearly.years.map((y, i) => `${y}: ${fullFmt.format(yearly.totals[i])}`).join(" · ")}. *Routed enquiries start on 5 Dec 2019.
        All calendar years are shown regardless of the selected date range.
      </p>
    </div>
  );
}

export function LeadsModule() {
  const [selection, setSelection] = useDateRange();
  const leads = useAnalytics<LeadsData>("leads", selection);
  const response = leads.response;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-[1.65rem]">Lead Sources</h1>
          <p className="mt-1 text-sm text-fg-muted">
            Understand where enquiries originate and how each source contributes to buyer interest.
          </p>
        </div>
        <DashboardDateDropdown
          key={`${selection.range}|${selection.from ?? ""}|${selection.to ?? ""}`}
          selection={selection}
          onChange={setSelection}
          resolved={response?.range}
          busy={leads.refreshing}
        />
      </div>

      {leads.error ? (
        <Alert
          tone="error"
          title={response ? "Could not update for the selected range. Showing the last loaded figures." : "Could not load lead sources data"}
        >
          <p>{leads.error}</p>
          <Button variant="secondary" size="sm" className="mt-2" onClick={leads.retry}>
            Try again
          </Button>
        </Alert>
      ) : null}

      {leads.loading ? <GlobalLoader variant="content" /> : null}

      {response ? <LeadsContent response={response} refreshing={leads.refreshing} selection={selection} /> : null}
    </div>
  );
}

function LeadsContent({
  response,
  refreshing,
  selection,
}: {
  response: AnalyticsResponse<LeadsData>;
  refreshing: boolean;
  selection: RangeSelection;
}) {
  const { data, range, definitions } = response;
  const [trendView, setTrendView] = useState<"compare" | "sparklines">("compare");

  const kpi = (id: string) => data.kpis.find((item) => item.id === id);
  const routedKpi = kpi("routedEnquiries");
  const buyersKpi = kpi("uniqueBuyers");
  const multiKpi = kpi("multiSourceBuyers");
  const activeSourcesKpi = kpi("activeSources");
  const totalBuyersKpi = kpi("totalBuyers");

  const unrecordedCount = data.sourceQuality?.unrecordedEnquiries ?? 0;
  const unknownCount = data.sourceQuality?.unknownEnquiries ?? 0;
  const unmappedTotal = unrecordedCount + unknownCount;

  const fallbackEnquiryTrend = data.sourceTrends.reduce<LeadsData["sourceTrends"][number]["points"]>(
    (acc, trend) => trend.points.map((p, i) => ({ ...p, value: (acc[i]?.value ?? 0) + p.value })),
    [],
  );
  const enquiryTrend = data.enquiryTrend ?? fallbackEnquiryTrend;

  const donutSlices = toDonutSlices(data.sources);
  const activeTotal = data.sources.reduce((sum, s) => sum + s.enquiries, 0);

  return (
    <div aria-busy={refreshing} className={cn("flex flex-col gap-5 transition-opacity", refreshing && "opacity-65")}>
      {/* 1. Headline KPI Cards (strictly period-based) */}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Lead source headline figures">
        <li>
          <DashboardKpiCard
            id="leads-routed"
            title="Routed Enquiries"
            kpi={routedKpi}
            range={range}
            theme="purple"
            trend={enquiryTrend}
            definition={definitions.routedEnquiries}
            icon={icon(ICON.inbox)}
          />
        </li>
        <li>
          <DashboardKpiCard
            id="leads-buyers"
            title="Buyers with Routed Enquiries"
            kpi={buyersKpi}
            range={range}
            theme="blue"
            definition={definitions.uniqueBuyers}
            extraNote="Distinct non-zero Buyer_ID values in EAA_EMAIL_REDIRECT_HISTORY. Duplicate buyer records are not merged."
            icon={icon(ICON.users)}
          />
        </li>
        <li>
          <DashboardKpiCard
            id="leads-multi"
            title="Buyers with Several Sources"
            kpi={multiKpi}
            range={range}
            theme="green"
            definition={definitions.multiSourceBuyers}
            extraNote="Distinct buyers with routed enquiries from 2 or more valid BUYER_SOURCE channels in this period."
            icon={icon(ICON.layers)}
          />
        </li>
        <li>
          <DashboardKpiCard
            id="leads-sources"
            title="Sources with Enquiries"
            kpi={activeSourcesKpi}
            range={range}
            theme="amber"
            definition={definitions.activeSources}
            extraNote={
              unmappedTotal > 0
                ? `${fullFmt.format(unmappedTotal)} routed enquiries in this period have no mapped source ID and are excluded from this count.`
                : "Distinct valid BUYER_SOURCE channels with at least one routed enquiry in this period."
            }
            icon={icon(ICON.globe)}
          />
        </li>
      </ul>

      {/* 2. Distribution Donut + Enquiry Trend Over Time */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <AnalyticsCard
          id="source-share"
          title="Enquiry share by source"
          subtitle={`Share of ${fullFmt.format(activeTotal)} routed enquiries · ${range.label}`}
          definition={definitions.enquiriesBySource}
          className="xl:col-span-5"
        >
          {activeTotal === 0 ? (
            <p className="flex flex-1 items-center justify-center py-12 text-sm text-fg-muted">No routed enquiries in this period.</p>
          ) : (
            <DonutChart slices={donutSlices} centerLabel="Enquiries" label="Routed enquiries by source" />
          )}
        </AnalyticsCard>

        <AnalyticsCard
          id="source-trends"
          title="Enquiry trends by source"
          subtitle={`Per ${range.granularity} · ${range.label}`}
          definition={definitions.enquiriesBySource}
          className="xl:col-span-7"
          actions={
            <div role="tablist" aria-label="Trend view" className="inline-flex rounded-lg bg-surface-muted p-0.5 text-xs font-medium">
              <button
                type="button"
                role="tab"
                aria-selected={trendView === "compare"}
                onClick={() => setTrendView("compare")}
                className={cn(
                  "rounded-md px-2.5 py-1 transition-colors",
                  trendView === "compare" ? "bg-surface text-brand-700 shadow-card" : "text-fg-muted hover:text-fg",
                )}
              >
                Comparison
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={trendView === "sparklines"}
                onClick={() => setTrendView("sparklines")}
                className={cn(
                  "rounded-md px-2.5 py-1 transition-colors",
                  trendView === "sparklines" ? "bg-surface text-brand-700 shadow-card" : "text-fg-muted hover:text-fg",
                )}
              >
                All sources
              </button>
            </div>
          }
        >
          {trendView === "compare" ? (
            <SourceComparisonChart trends={data.sourceTrends} range={range} />
          ) : (
            <SourceTrends trends={data.sourceTrends} />
          )}
        </AnalyticsCard>
      </div>

      {/* 3. Main Enquiries by Source Table */}
      <AnalyticsCard
        id="by-source"
        title="Enquiries by source"
        subtitle={`Source recorded on each routed enquiry (rather than BUYER.Buyer_Source_ID) · ${range.label}`}
        definition={definitions.enquiriesBySource}
        actions={
          unmappedTotal > 0 ? (
            <Badge tone="warning">
              {fullFmt.format(unmappedTotal)} unrecorded / unmapped
            </Badge>
          ) : null
        }
        flush
      >
        <SourceTable sources={data.sources} previousLabel={range.previous.label} />
      </AnalyticsCard>

      {/* 4. Website Enquiry Handling + Multiple-Source Buyers & Buyer Context */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <AnalyticsCard
          id="website-enquiries"
          title="Website enquiry channels"
          subtitle="Routed Website enquiries vs new website form submissions"
          definition={definitions.websiteFormEnquiries}
          className="xl:col-span-6"
        >
          <WebsiteEnquiryCard
            websiteForm={data.websiteForm}
            websiteRouted={data.websiteRouted}
            range={range}
            selection={selection}
          />
        </AnalyticsCard>

        <AnalyticsCard
          id="multi-source"
          title="Buyers with multiple sources"
          subtitle="Why each enquiry's source matters more than a single stored buyer source"
          definition={definitions.multiSourceBuyers}
          className="xl:col-span-6"
        >
          <div className="flex flex-1 flex-col justify-between gap-5">
            <div className="flex flex-col gap-5">
              <div>
                <p className="mb-2 text-xs font-medium text-fg-muted">Selected period ({range.label})</p>
                {data.multiSource.buyersInRange === 0 ? (
                  <p className="text-sm text-fg-muted">No buyers with a mapped enquiry source in this period.</p>
                ) : (
                  <SegmentedBar
                    label="Buyers by number of valid sources in this period"
                    columns={["Sources", "Buyers"]}
                    parts={[
                      {
                        id: "single",
                        label: "One source",
                        value: Math.max(0, data.multiSource.buyersInRange - data.multiSource.multiSourceInRange),
                      },
                      {
                        id: "multi",
                        label: "Two or more sources",
                        value: data.multiSource.multiSourceInRange,
                      },
                    ]}
                  />
                )}
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-fg-muted">All history (since Dec 2019)</p>
                {data.multiSource.buyersAllTime === 0 ? (
                  <p className="text-sm text-fg-muted">No historical buyer source records found.</p>
                ) : (
                  <SegmentedBar
                    label="Buyers by number of valid sources, all history"
                    columns={["Sources", "Buyers"]}
                    parts={[
                      {
                        id: "single",
                        label: "One source",
                        value: Math.max(0, data.multiSource.buyersAllTime - data.multiSource.multiSourceAllTime),
                      },
                      {
                        id: "multi",
                        label: "Two or more sources",
                        value: data.multiSource.multiSourceAllTime,
                      },
                    ]}
                  />
                )}
              </div>
            </div>

            {/* Clearly separated Current Snapshot for Buyer Records */}
            <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-fg">Total Buyer Records</span>
                  <Badge tone="neutral">Current snapshot</Badge>
                </div>
                <span className="text-lg font-bold text-fg tabular-nums">
                  {totalBuyersKpi?.value != null ? fullFmt.format(totalBuyersKpi.value) : "Unavailable"}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-fg-muted">
                All rows in <code className="text-[11px]">BUYER</code> (not filtered by date; includes archived and unmerged duplicate email
                records). For buyer-to-sale attribution, see{" "}
                <Link
                  href={`/analytics/sales?${rangeQuery(selection).toString()}`}
                  className="font-medium text-brand-600 hover:text-brand-700 hover:underline"
                >
                  Sales Performance →
                </Link>
              </p>
            </div>
          </div>
        </AnalyticsCard>
      </div>

      {/* 5. Historical Yearly Table */}
      <AnalyticsCard
        id="yearly"
        title="Yearly enquiries by source"
        badge="All history"
        badgeTone="neutral"
        subtitle="Calendar-year totals across all recorded history (not filtered by date range)"
        definition={definitions.yearlySourceTrend}
        flush
      >
        <YearlyTable yearly={data.yearly} />
      </AnalyticsCard>

      {/* 6. Provenance & Metric Definitions */}
      <div className="mt-1 flex flex-col gap-3">
        <p className="text-xs text-fg-subtle">
          Calculated {new Date(response.generatedAt).toLocaleString("en-GB")} from the live Inland database (read-only; cached for up to 2
          minutes). Scope: all partner offices.
        </p>
        <DefinitionsPanel definitions={definitions} />
      </div>
    </div>
  );
}
