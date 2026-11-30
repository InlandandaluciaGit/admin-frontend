import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { rangeQuery } from "@/services/analytics.service";
import type { LeadsData, RangeSelection, ResolvedRange } from "@/types/analytics";

const fullFmt = new Intl.NumberFormat("en-GB");
const signedPct = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });

interface WebsiteEnquiryCardProps {
  websiteForm: LeadsData["websiteForm"];
  websiteRouted: LeadsData["websiteRouted"];
  range: ResolvedRange;
  selection: RangeSelection;
}

/**
 * Clarifies the two separate website enquiry pipelines (EAA routed enquiries
 * with source "Website" vs PropertyInquiry form submissions) and their overlap,
 * without summing them together.
 */
export function WebsiteEnquiryCard({ websiteForm, websiteRouted, range, selection }: WebsiteEnquiryCardProps) {
  const overlapRatio =
    websiteForm.submissions > 0 ? `${((websiteForm.matchedInRouted / websiteForm.submissions) * 100).toFixed(1)}%` : null;

  let routedDelta: string | null = null;
  if (websiteRouted) {
    const diff = websiteRouted.enquiries - websiteRouted.previousEnquiries;
    if (websiteRouted.previousEnquiries === 0) {
      routedDelta = diff === 0 ? "No change" : `${diff > 0 ? "+" : ""}${fullFmt.format(diff)} (0 before)`;
    } else {
      routedDelta = `${signedPct.format(diff / websiteRouted.previousEnquiries)} vs ${range.previous.label}`;
    }
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
          <p className="text-xs font-medium text-fg-muted">Website routed enquiries</p>
          {websiteRouted ? (
            <>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-fg tabular-nums">
                {fullFmt.format(websiteRouted.enquiries)}
              </p>
              <p className="mt-1 text-[11px] text-fg-subtle">{routedDelta}</p>
            </>
          ) : (
            <p className="mt-2 text-xs text-fg-muted">No &ldquo;Website&rdquo; source configured in BUYER_SOURCE.</p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
          <p className="text-xs font-medium text-fg-muted">Website form submissions</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-fg tabular-nums">
            {fullFmt.format(websiteForm.submissions)}
          </p>
          <p className="mt-1 text-[11px] text-fg-subtle">Stored in PropertyInquiry</p>
        </div>

        <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
          <p className="text-xs font-medium text-fg-muted">Matched in routed</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-fg tabular-nums">
            {fullFmt.format(websiteForm.matchedInRouted)}
          </p>
          <p className="mt-1 text-[11px] text-fg-subtle">
            {overlapRatio ? `${overlapRatio} of form submissions (±24h)` : "No form submissions in period"}
          </p>
        </div>
      </div>

      <div className="flex gap-3 rounded-xl border border-border bg-surface-muted/40 p-4 text-xs text-fg-muted">
        <Icon name="info" size={16} className="mt-0.5 shrink-0 text-fg-subtle" />
        <div>
          <p className="font-semibold text-fg">About website enquiries</p>
          <p className="mt-1 leading-relaxed">
            Website enquiries are recorded through two separate channels: routed enquiries and direct website form submissions. The matched
            figure identifies submissions that also appear in routed enquiry records.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-fg-muted">
        <span>Denominator for overlap: total form submissions in {range.label}.</span>
        <Link
          href={`/analytics/website?${rangeQuery(selection).toString()}`}
          className="font-medium text-brand-600 hover:text-brand-700 hover:underline"
        >
          Website Performance →
        </Link>
      </div>
    </div>
  );
}
