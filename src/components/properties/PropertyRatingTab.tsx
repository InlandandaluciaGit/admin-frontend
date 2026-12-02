"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { fetchPropertyRatings, savePropertyRating } from "@/services/propertyForm.service";
import type { PropertyEvaluationItem, PropertyEvaluationResponse, PropertyEvaluationScores } from "@/types/propertyForm";

interface PropertyRatingTabProps {
  propertyId?: number;
  propertyRef?: string;
}

const CRITERIA: Array<{ key: keyof PropertyEvaluationScores; label: string; help: string }> = [
  { key: "generalImpression", label: "General Impression", help: "Overall appeal upon arrival" },
  { key: "valueForMoney", label: "Value for Money", help: "Asking price relative to condition and plot" },
  { key: "accessToTheProperty", label: "Access to Property", help: "Road quality and approach" },
  { key: "location", label: "Location", help: "Setting, privacy and surroundings" },
  { key: "evaluationView", label: "Views", help: "Outlook from terraces and rooms" },
  { key: "outsideSpace", label: "Outside Space", help: "Garden, patio, pool and plot usability" },
  { key: "closeToAmenities", label: "Close to Amenities", help: "Proximity to shops, bars and town" },
  { key: "generalStructure", label: "General Structure", help: "Walls, foundations and damp check" },
  { key: "roofStructure", label: "Roof Structure", help: "Tiles, beams and waterproofing" },
  { key: "houseLayout", label: "House Layout", help: "Room flow, natural light and practicality" },
  { key: "publicTransport", label: "Public Transport", help: "Access to bus or rail links" },
  { key: "cleanAndTidy", label: "Clean & Tidy", help: "Presentation and readiness for viewings" },
];

const EMPTY_SCORES: PropertyEvaluationScores = {
  generalImpression: 0,
  valueForMoney: 0,
  accessToTheProperty: 0,
  location: 0,
  evaluationView: 0,
  outsideSpace: 0,
  closeToAmenities: 0,
  generalStructure: 0,
  roofStructure: 0,
  houseLayout: 0,
  publicTransport: 0,
  cleanAndTidy: 0,
};

function computeMean(item: PropertyEvaluationScores): number | null {
  const vals = CRITERIA.map((c) => item[c.key]).filter((v) => v > 0);
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function PropertyRatingTab({ propertyId, propertyRef }: PropertyRatingTabProps) {
  const [data, setData] = useState<PropertyEvaluationResponse | null>(null);
  const [loadedPropertyId, setLoadedPropertyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvalId, setEditingEvalId] = useState<number | undefined>(undefined);
  const [scores, setScores] = useState<PropertyEvaluationScores>(EMPTY_SCORES);
  const [comments, setComments] = useState("");

  const loading = Boolean(propertyId && loadedPropertyId !== propertyId && !error);

  useEffect(() => {
    if (!propertyId) return;
    let active = true;
    fetchPropertyRatings(propertyId)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
        setLoadedPropertyId(propertyId);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load property ratings.");
        setLoadedPropertyId(propertyId);
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  const startNew = () => {
    setEditingEvalId(undefined);
    setScores(EMPTY_SCORES);
    setComments("");
    setSuccessMsg(null);
    setFormOpen(true);
  };

  const startEdit = (item: PropertyEvaluationItem) => {
    setEditingEvalId(item.evaluationId);
    setScores({
      generalImpression: item.generalImpression,
      valueForMoney: item.valueForMoney,
      accessToTheProperty: item.accessToTheProperty,
      location: item.location,
      evaluationView: item.evaluationView,
      outsideSpace: item.outsideSpace,
      closeToAmenities: item.closeToAmenities,
      generalStructure: item.generalStructure,
      roofStructure: item.roofStructure,
      houseLayout: item.houseLayout,
      publicTransport: item.publicTransport,
      cleanAndTidy: item.cleanAndTidy,
    });
    setComments(item.comments);
    setSuccessMsg(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId) return;

    const hasAnyScore = Object.values(scores).some((v) => v > 0);
    if (!hasAnyScore && !comments.trim()) {
      setError("Please select at least one criterion rating or enter comments before saving.");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await savePropertyRating(propertyId, { ...scores, comments }, editingEvalId);
      setData(updated);
      setFormOpen(false);
      setEditingEvalId(undefined);
      setSuccessMsg(editingEvalId ? "Property rating updated." : "Property evaluation saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save rating.");
    } finally {
      setSaving(false);
    }
  };

  const overallAverage = useMemo(() => {
    if (!data) return null;
    const vals = Object.values(data.averages).filter((v) => v > 0);
    if (vals.length === 0) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }, [data]);

  if (!propertyId) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface-muted/30 px-6 py-12 text-center">
        <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
          <Icon name="star" size={18} />
        </span>
        <p className="mt-3 text-sm font-semibold text-fg">Ratings available after saving</p>
        <p className="mt-1 max-w-md text-xs text-fg-muted">
          Save this property first to record staff or viewer evaluations across all 12 condition and value criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold tracking-tight text-fg">
            Property Ratings &amp; Evaluations {propertyRef ? <span className="font-medium text-fg-muted">({propertyRef})</span> : null}
          </h3>
          <p className="mt-0.5 text-xs text-fg-muted">
            {data?.items.length ?? 0} evaluation{(data?.items.length ?? 0) === 1 ? "" : "s"} recorded on a 1–5 scale.
          </p>
        </div>

        <Button
          type="button"
          variant={formOpen ? "secondary" : "primary"}
          size="sm"
          onClick={() => (formOpen ? setFormOpen(false) : startNew())}
        >
          {formOpen ? "Close Rating Form" : "Add Evaluation"}
        </Button>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {successMsg ? <Alert tone="info">{successMsg}</Alert> : null}

      {/* Add / Edit Evaluation Form */}
      {formOpen ? (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-5 rounded-xl border border-border bg-surface-muted/25 p-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="text-sm font-bold text-fg">{editingEvalId ? "Edit Evaluation" : "New Staff Evaluation"}</h4>
            <span className="text-xs text-fg-muted">Click a score from 1 to 5 (click again to clear)</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CRITERIA.map((criterion) => {
              const currentVal = scores[criterion.key];
              return (
                <div key={criterion.key} className="rounded-lg border border-border bg-surface p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-fg">{criterion.label}</p>
                      <p className="text-[11px] text-fg-subtle">{criterion.help}</p>
                    </div>
                    <span className="text-xs font-bold text-brand-700 tabular-nums">
                      {currentVal > 0 ? `${currentVal}/5` : "—"}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          setScores((prev) => ({
                            ...prev,
                            [criterion.key]: prev[criterion.key] === n ? 0 : n,
                          }))
                        }
                        className={cn(
                          "h-8 rounded-md border text-xs font-semibold transition-colors tabular-nums",
                          currentVal === n
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-border bg-surface text-fg-muted hover:border-brand-300 hover:text-fg",
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div>
            <label htmlFor="rating-comments" className="mb-1.5 block text-xs font-semibold text-fg">
              Evaluation Comments
            </label>
            <textarea
              id="rating-comments"
              rows={3}
              maxLength={2000}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Optional observations about condition, work required, or standout features..."
              className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-fg placeholder:text-fg-subtle focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            />
            <span className="mt-1 block text-right text-[11px] text-fg-subtle tabular-nums">{comments.length} / 2000</span>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={saving}>
              {editingEvalId ? "Update Rating" : "Save Rating"}
            </Button>
          </div>
        </form>
      ) : null}

      {loading ? (
        <GlobalLoader variant="content" className="py-12" />
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface-muted/20 px-6 py-10 text-center text-sm text-fg-muted">
          No evaluations have been submitted for this property yet.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Average Breakdown */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <span className="text-xs font-bold tracking-wide text-fg-muted uppercase">Average Criterion Scores</span>
              {overallAverage !== null ? (
                <span className="text-sm font-bold text-brand-700 tabular-nums">
                  Overall: {overallAverage.toFixed(1)} / 5.0
                </span>
              ) : null}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {(
                [
                  ["General Impression", data.averages.generalImpression],
                  ["Value for Money", data.averages.valueForMoney],
                  ["Access / Location", data.averages.location],
                  ["Views", data.averages.evaluationView],
                  ["Outside Space", data.averages.outsideSpace],
                  ["Amenities", data.averages.closeToAmenities],
                  ["Structure", data.averages.generalStructure],
                  ["Roof", data.averages.roofStructure],
                  ["Clean & Tidy", data.averages.cleanAndTidy],
                ] as Array<[string, number]>
              ).map(([label, score]) => (
                <div key={label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-fg-muted">{label}</span>
                  <span className="font-semibold text-fg tabular-nums">{score > 0 ? score.toFixed(1) : "—"}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Individual Evaluation Rows */}
          <div className="divide-y divide-border rounded-xl border border-border bg-surface">
            {data.items.map((item) => {
              const mean = computeMean(item);
              return (
                <div key={item.evaluationId} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-fg">
                        {item.userName || `${item.userType} #${item.contactId || item.buyerId || item.evaluationId}`}
                      </span>
                      <Badge tone={item.userType === "User" ? "brand" : "neutral"}>{item.userType}</Badge>
                      <span className="text-xs text-fg-subtle">{formatDate(item.dateCreated)}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      {mean !== null ? (
                        <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700 tabular-nums">
                          {mean.toFixed(1)} / 5
                        </span>
                      ) : null}
                      {item.userType === "User" ? (
                        <Button type="button" variant="secondary" size="sm" onClick={() => startEdit(item)}>
                          Edit
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {item.comments ? (
                    <p className="rounded-lg bg-surface-muted/40 px-3 py-2 text-xs leading-relaxed text-fg">{item.comments}</p>
                  ) : null}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-fg-muted">
                    {CRITERIA.filter((c) => item[c.key] > 0).map((c) => (
                      <span key={c.key}>
                        {c.label}: <strong className="font-semibold text-fg tabular-nums">{item[c.key]}/5</strong>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
