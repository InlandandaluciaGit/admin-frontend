"use client";

import { AnalyticsCard } from "@/components/dashboard/AnalyticsCard";
import { DashboardKpiCard } from "@/components/dashboard/DashboardKpiGrid";
import { CategorySection } from "@/components/homepage/CategorySection";
import { FeaturedListTable } from "@/components/homepage/FeaturedListTable";
import { HistoryLimitation, RotationRules } from "@/components/homepage/RotationRules";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useAnalytics } from "@/hooks/useAnalytics";
import { cn } from "@/lib/cn";
import type { HomepageData, RangeSelection } from "@/types/analytics";

const fullFmt = new Intl.NumberFormat("en-GB");

/** The homepage selection is current state only; the API ignores the range, so none is offered. */
const CURRENT: RangeSelection = { range: "30d" };

const icon = (d: string) => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICON = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  flame: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z",
  star: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
  building: "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4",
};

export function HomepageModule() {
  const homepage = useAnalytics<HomepageData>("homepage-rotation", CURRENT);
  const response = homepage.response;
  const data = response?.data;
  const range = response?.range;
  const definitions = response?.definitions ?? {};

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-[1.65rem]">Homepage Rotation</h1>
          <p className="mt-1 text-sm text-fg-muted">Understand how properties are selected and displayed across the homepage.</p>
        </div>
        {data ? (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-2 shadow-card">
              <span className="relative flex size-2.5" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success-600 opacity-40 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2.5 rounded-full bg-success-600" />
              </span>
              <span className="text-xs">
                <span className="block font-semibold text-fg">Current selection</span>
                <span className="block text-fg-muted">
                  Computed {new Date(data.computedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={homepage.retry}
              disabled={homepage.refreshing}
              aria-label="Refresh homepage selection"
            >
              {homepage.refreshing ? <GlobalLoader variant="inline" /> : "Refresh"}
            </Button>
          </div>
        ) : null}
      </div>

      {homepage.error ? (
        <Alert tone="error" title="Could not load the homepage selection">
          <p>{homepage.error}</p>
          <Button variant="secondary" size="sm" className="mt-2" onClick={homepage.retry}>
            Try again
          </Button>
        </Alert>
      ) : null}

      {homepage.loading ? <GlobalLoader variant="content" /> : null}

      {data && range ? (
        <div aria-busy={homepage.refreshing} className={cn("flex flex-col gap-5 transition-opacity", homepage.refreshing && "opacity-65")}>
          {/* 1. 4-Card KPI Row matching Lead Sources */}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Homepage selection summary">
            <li>
              <DashboardKpiCard
                id="hp-new"
                title="New Listings"
                kpi={{ id: "newListings", value: data.pools.newEligible ?? data.pools.newWithin30Days }}
                range={range}
                theme="purple"
                badge={`Shown ${data.sections.newListings.length}/${data.limit}`}
                showInfo
                extraNote={data.rules.newListings}
                icon={icon(ICON.home)}
                footer={`${fullFmt.format(data.pools.newWithin30Days)} listed in 30d · ${fullFmt.format(data.pools.priceReduced)} reduced`}
              />
            </li>
            <li>
              <DashboardKpiCard
                id="hp-popular"
                title="Popular of the Week"
                kpi={{ id: "popular", value: data.pools.popularEligible }}
                range={range}
                theme="blue"
                badge={`Shown ${data.sections.popular.length}/${data.limit}`}
                showInfo
                extraNote={data.rules.popular}
                icon={icon(ICON.flame)}
                footer={
                  data.popularFellBack
                    ? "Fallback active: lifetime enquiries"
                    : "Live with ≥ 1 enquiry in last 7 days"
                }
              />
            </li>
            <li>
              <DashboardKpiCard
                id="hp-exclusives"
                title="Exclusive Featured"
                kpi={{ id: "exclusives", value: data.pools.featuredLive }}
                range={range}
                theme="green"
                badge={`Shown ${data.sections.exclusives.length}/${data.limit}`}
                showInfo
                extraNote={data.rules.exclusives}
                icon={icon(ICON.star)}
                footer={
                  data.pools.featuredLiveExpired > 0
                    ? `${fullFmt.format(data.pools.featuredTotal)} total · ${fullFmt.format(data.pools.featuredLiveExpired)} past expiry`
                    : `Live on featured list (${fullFmt.format(data.pools.featuredTotal)} total)`
                }
              />
            </li>
            <li>
              <DashboardKpiCard
                id="hp-live"
                title="Eligible Live Pool"
                kpi={{ id: "liveProperties", value: data.pools.live }}
                range={range}
                theme="amber"
                showInfo
                extraNote={data.rules.shared}
                icon={icon(ICON.building)}
                footer="Display = 1 · For Sale or Under Offer"
              />
            </li>
          </ul>

          {/* 2. Three Homepage Property Lists */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 2xl:grid-cols-3">
            <CategorySection id="newListings" items={data.sections.newListings} limit={data.limit} rule={data.rules.newListings} />
            <CategorySection
              id="popular"
              items={data.sections.popular}
              limit={data.limit}
              rule={data.rules.popular}
              notice={
                data.popularFellBack ? (
                  <Alert tone="warning">No live property had an enquiry in the last 7 days, so the website is ranking by lifetime enquiries.</Alert>
                ) : null
              }
            />
            <div className="lg:col-span-2 2xl:col-span-1">
              <CategorySection
                id="exclusives"
                items={data.sections.exclusives}
                limit={data.limit}
                rule={data.rules.exclusives}
                featuredByRef={new Map(data.featured.map((e) => [e.ref, e]))}
              />
            </div>
          </div>

          {/* 3. Featured List Table */}
          <AnalyticsCard
            id="featured-list"
            title="Featured list"
            subtitle="Every entry staff have added to FEATURED_PROPERTY, with expiry status and homepage position"
            definition={definitions.featuredList}
            note="The website does not check the expiry date: a live property past its expiry stays eligible for Exclusive Featured."
            flush
          >
            <FeaturedListTable entries={data.featured} />
          </AnalyticsCard>

          {/* 4. Selection Rules & History Note */}
          <AnalyticsCard
            id="rotation-rules"
            title="How selection works"
            subtitle="The website's own discovery & deduplication logic (homepageDiscovery.ts)"
            definition={definitions.homepageSections}
            note={`${data.rules.popular}\n\n${data.rules.newListings}\n\n${data.rules.exclusives}\n\n${data.rules.shared}`}
          >
            <RotationRules limit={data.limit} />
          </AnalyticsCard>

          <HistoryLimitation />
        </div>
      ) : null}
    </div>
  );
}
