"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, type TableColumn } from "@/components/ui/Table";
import type { LeadsData } from "@/types/analytics";

const full = new Intl.NumberFormat("en-GB");
const signed = new Intl.NumberFormat("en-GB", { signDisplay: "exceptZero" });

type Row = LeadsData["sources"][number];

function formatShare(enquiries: number, total: number): string {
  if (total <= 0) return "0.0%";
  return `${((enquiries / total) * 100).toFixed(1)}%`;
}

function formatChangePct(current: number, previous: number): string | null {
  if (previous <= 0) return null;
  const pct = ((current - previous) / previous) * 100;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

/**
 * Enquiries per source: count, share (visual bar + %), distinct buyers and
 * change against the previous period, with a reconciliation footer matching the
 * Routed Enquiries KPI total.
 */
export function SourceTable({ sources, previousLabel }: { sources: Row[]; previousLabel: string }) {
  const [expanded, setExpanded] = useState(false);

  if (sources.length === 0) {
    return (
      <EmptyState
        title="No routed enquiries in this period"
        description="No routed enquiry records matched the selected date range or the comparison window."
        className="py-10"
      />
    );
  }

  const totalEnquiries = sources.reduce((sum, row) => sum + row.enquiries, 0);
  const totalPrevious = sources.reduce((sum, row) => sum + row.previousEnquiries, 0);
  const netDiff = totalEnquiries - totalPrevious;
  const netPct = formatChangePct(totalEnquiries, totalPrevious);
  const rows = expanded ? sources : sources.slice(0, 12);

  const columns: TableColumn<Row>[] = [
    {
      id: "source",
      header: "Source",
      cell: (row) => (
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-fg">{row.label}</span>
          {row.status === "unrecorded" ? <Badge tone="neutral">Unrecorded</Badge> : null}
          {row.status === "unknown" ? <Badge tone="warning">Unmapped ID</Badge> : null}
        </span>
      ),
    },
    {
      id: "enquiries",
      header: "Enquiries",
      align: "right",
      cell: (row) => <span className="font-medium tabular-nums">{full.format(row.enquiries)}</span>,
    },
    {
      id: "share",
      header: "Share",
      hideBelow: "sm",
      cell: (row) => {
        const pctWidth = totalEnquiries > 0 ? (row.enquiries / totalEnquiries) * 100 : 0;
        return (
          <span className="flex items-center gap-2.5">
            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-brand-100" aria-hidden="true">
              <span className="block h-full rounded-full bg-chart-1" style={{ width: `${pctWidth}%` }} />
            </span>
            <span className="w-12 text-right text-xs text-fg-muted tabular-nums">
              {formatShare(row.enquiries, totalEnquiries)}
            </span>
          </span>
        );
      },
    },
    {
      id: "buyers",
      header: "Buyers",
      align: "right",
      hideBelow: "md",
      cell: (row) => <span className="tabular-nums">{full.format(row.buyers)}</span>,
    },
    {
      id: "change",
      header: "Change",
      align: "right",
      hideBelow: "md",
      cell: (row) => {
        const diff = row.enquiries - row.previousEnquiries;
        const pct = formatChangePct(row.enquiries, row.previousEnquiries);
        return (
          <span
            className="inline-flex items-baseline justify-end gap-1.5 tabular-nums"
            title={`${full.format(row.previousEnquiries)} in ${previousLabel}`}
          >
            <span
              className={
                diff > 0
                  ? "font-medium text-success-700"
                  : diff < 0
                    ? "font-medium text-danger-700"
                    : "text-fg-muted"
              }
            >
              {diff === 0 ? "0" : signed.format(diff)}
            </span>
            {pct ? <span className="text-xs text-fg-subtle">({pct})</span> : null}
          </span>
        );
      },
    },
  ];

  return (
    <div>
      <Table columns={columns} rows={rows} rowKey={(row) => row.id} caption="Routed enquiries by source" />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/40 px-5 py-3 text-xs text-fg-muted">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            Reconciled total: <strong className="text-fg tabular-nums">{full.format(totalEnquiries)}</strong> routed enquiries (100.0%) ·{" "}
            <span className="tabular-nums">
              {netDiff === 0 ? "0" : signed.format(netDiff)}
              {netPct ? ` (${netPct})` : ""}
            </span>{" "}
            vs {full.format(totalPrevious)} ({previousLabel})
          </span>
          <span className="text-fg-subtle">
            Buyers column is distinct per source and cannot be summed across rows because multi-source buyers appear in multiple sources.
          </span>
        </div>

        {sources.length > 12 ? (
          <Button variant="ghost" size="sm" onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Show top 12" : `Show all ${sources.length} sources`}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
