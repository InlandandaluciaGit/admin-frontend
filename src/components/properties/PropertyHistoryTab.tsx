"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { Icon } from "@/components/ui/Icon";
import { addPropertyHistoryEntry, fetchPropertyHistory } from "@/services/propertyForm.service";
import type { PropertyHistoryItem, PropertyHistoryTypeOption } from "@/types/propertyForm";

interface PropertyHistoryTabProps {
  propertyId?: number;
  propertyRef?: string;
}

const euroFmt = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

function formatDateTime(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "—", time: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: "—", time: "" };
  return {
    date: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }),
  };
}

function getTypeTone(typeId: number): "success" | "warning" | "danger" | "brand" | "accent" | "neutral" {
  if (typeId === 4 || typeId === 30) return "danger";
  if (typeId === 28 || typeId === 29) return "warning";
  if (typeId === 14 || typeId === 27) return "brand";
  if (typeId === 15 || typeId === 16 || typeId === 31) return "accent";
  if (typeId === 1 || typeId === 5) return "success";
  return "neutral";
}

export function PropertyHistoryTab({ propertyId, propertyRef }: PropertyHistoryTabProps) {
  const [items, setItems] = useState<PropertyHistoryItem[]>([]);
  const [historyTypes, setHistoryTypes] = useState<PropertyHistoryTypeOption[]>([]);
  const [loadedPropertyId, setLoadedPropertyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedTypeId, setSelectedTypeId] = useState<string>("");
  const [noteText, setNoteText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loading = Boolean(propertyId && loadedPropertyId !== propertyId && !error);

  useEffect(() => {
    if (!propertyId) return;
    let active = true;
    fetchPropertyHistory(propertyId)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setHistoryTypes(res.historyTypes);
        setSelectedTypeId((prev) => {
          if (prev || res.historyTypes.length === 0) return prev;
          const defaultOpt = res.historyTypes.find((t) => /vendor|call|email|note/i.test(t.name)) ?? res.historyTypes[0];
          return String(defaultOpt.id);
        });
        setError(null);
        setLoadedPropertyId(propertyId);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load property history.");
        setLoadedPropertyId(propertyId);
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId || !selectedTypeId || !noteText.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await addPropertyHistoryEntry(propertyId, {
        typeId: Number(selectedTypeId),
        historyText: noteText.trim(),
      });
      setItems(res.items);
      setNoteText("");
      setComposerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save history entry.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!propertyId) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface-muted/30 px-6 py-12 text-center">
        <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <Icon name="clock" size={18} />
        </span>
        <p className="mt-3 text-sm font-semibold text-fg">No history recorded yet</p>
        <p className="mt-1 max-w-md text-xs text-fg-muted">
          Save this property first to create its Property Reference and begin tracking status updates, enquiries and staff activity.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold tracking-tight text-fg">
            Activity & History {propertyRef ? <span className="font-medium text-fg-muted">({propertyRef})</span> : null}
          </h3>
          <p className="mt-0.5 text-xs text-fg-muted">
            {items.length} recorded event{items.length === 1 ? "" : "s"} from dbo.PROPERTY_HISTORY.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setComposerOpen((v) => !v)}
        >
          {composerOpen ? "Close Note Form" : "Add History Note"}
        </Button>
      </div>

      {composerOpen ? (
        <form onSubmit={(e) => void handleAddEntry(e)} className="space-y-3 rounded-xl border border-border bg-surface-muted/30 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[260px_minmax(0,1fr)]">
            <div>
              <label htmlFor="hist-type" className="mb-1 block text-xs font-semibold text-fg">
                Activity Type
              </label>
              <select
                id="hist-type"
                value={selectedTypeId}
                onChange={(e) => setSelectedTypeId(e.target.value)}
                className="h-9 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-fg focus:border-brand-500 focus:outline-none"
              >
                {historyTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="hist-note" className="mb-1 block text-xs font-semibold text-fg">
                Description / Note
              </label>
              <textarea
                id="hist-note"
                rows={2}
                maxLength={3000}
                required
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Enter call note, vendor feedback, or status update..."
                className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-fg placeholder:text-fg-subtle focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setComposerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={submitting} disabled={!noteText.trim()}>
              Save Entry
            </Button>
          </div>
        </form>
      ) : null}

      {error ? <Alert tone="error">{error}</Alert> : null}

      {loading ? (
        <GlobalLoader variant="content" className="py-12" />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface-muted/20 px-6 py-10 text-center text-sm text-fg-muted">
          No history records exist yet for this property.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-muted/50 text-xs font-semibold text-fg-muted">
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-3 py-3">Activity</th>
                <th className="px-3 py-3">Description</th>
                <th className="px-4 py-3">Agent / User</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {items.map((row) => {
                const dt = formatDateTime(row.createDate);
                return (
                  <tr key={row.historyId} className="align-top hover:bg-surface-muted/30">
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      <p className="text-xs font-semibold text-fg">{dt.date}</p>
                      {dt.time ? <p className="text-[11px] text-fg-muted">{dt.time}</p> : null}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <Badge tone={getTypeTone(row.typeId)}>{row.typeName}</Badge>
                    </td>
                    <td className="px-3 py-3 text-xs leading-relaxed text-fg">
                      <p>{row.historyText || "—"}</p>
                      {(row.priceChanged && (row.oldPrice !== null || row.newPrice !== null)) || row.buyerName ? (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-fg-muted">
                          {row.priceChanged && (row.oldPrice !== null || row.newPrice !== null) ? (
                            <span className="rounded bg-brand-50 px-2 py-0.5 font-medium text-brand-700 tabular-nums">
                              Price: {row.oldPrice !== null ? euroFmt.format(row.oldPrice) : "—"} &rarr;{" "}
                              {row.newPrice !== null ? euroFmt.format(row.newPrice) : "—"}
                            </span>
                          ) : null}
                          {row.buyerName ? <span>Buyer: {row.buyerName}</span> : null}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-fg-muted whitespace-nowrap">
                      {row.modifiedByName || "System"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
