"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import type { AdminPropertyListFilters, PropertyLookups } from "@/types/propertyForm";

export const EMPTY_PROPERTY_FILTERS: AdminPropertyListFilters = {
  propertyTypeId: "",
  statusId: "",
  countryId: "",
  regionId: "",
  areaId: "",
  postcodeId: "",
  minPrice: "",
  maxPrice: "",
  minBedrooms: "",
  minBathrooms: "",
};

export function countActiveFilters(filters: AdminPropertyListFilters): number {
  return Object.values(filters).filter((v) => v.trim() !== "").length;
}

interface PropertyAdvancedFiltersPanelProps {
  open: boolean;
  lookups: PropertyLookups | null;
  filters: AdminPropertyListFilters;
  onApply: (next: AdminPropertyListFilters) => void;
  onReset: () => void;
  onClose: () => void;
}

const selectClass =
  "h-9 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-xs font-medium text-fg transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";
const inputClass =
  "h-9 w-full rounded-lg border border-border-strong bg-surface px-2.5 text-xs font-medium text-fg placeholder:text-fg-subtle transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function PropertyAdvancedFiltersPanel({
  open,
  lookups,
  filters,
  onApply,
  onReset,
  onClose,
}: PropertyAdvancedFiltersPanelProps) {
  const [draft, setDraft] = useState<AdminPropertyListFilters>(filters);
  const [prevFilters, setPrevFilters] = useState(filters);

  if (prevFilters !== filters) {
    setPrevFilters(filters);
    setDraft(filters);
  }

  const filteredRegions = useMemo(() => {
    if (!lookups) return [];
    const cId = Number(draft.countryId);
    if (!cId) return lookups.regions;
    return lookups.regions.filter((r) => r.countryIds.includes(cId));
  }, [lookups, draft.countryId]);

  const filteredTowns = useMemo(() => {
    if (!lookups) return [];
    const rId = Number(draft.regionId);
    if (!rId) return lookups.towns;
    return lookups.towns.filter((t) => t.regionIds.includes(rId));
  }, [lookups, draft.regionId]);

  const filteredPostcodes = useMemo(() => {
    if (!lookups) return [];
    const rId = Number(draft.regionId);
    const aId = Number(draft.areaId);
    return lookups.postcodes.filter((p) => {
      if (aId && p.areaId !== aId) return false;
      if (rId && p.regionId !== rId) return false;
      return true;
    });
  }, [lookups, draft.regionId, draft.areaId]);

  const activeCount = countActiveFilters(filters);
  const draftCount = countActiveFilters(draft);

  return (
    <div
      aria-hidden={!open}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
        open ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="overflow-hidden">
        <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Icon name="sliders" size={16} className="text-brand-600" />
              <h2 className="text-sm font-semibold text-fg">Advanced Filters</h2>
              {activeCount > 0 ? <Badge tone="brand">{activeCount} active</Badge> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Collapse advanced filters"
              className="rounded-md p-1 text-fg-subtle hover:bg-surface-muted hover:text-fg"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="filter-type" className="mb-1 block text-xs font-medium text-fg-muted">
                Property Type
              </label>
              <select
                id="filter-type"
                value={draft.propertyTypeId}
                onChange={(e) => setDraft((d) => ({ ...d, propertyTypeId: e.target.value }))}
                className={selectClass}
              >
                <option value="">All Property Types</option>
                {lookups?.propertyTypes.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-status" className="mb-1 block text-xs font-medium text-fg-muted">
                Property Status
              </label>
              <select
                id="filter-status"
                value={draft.statusId}
                onChange={(e) => setDraft((d) => ({ ...d, statusId: e.target.value }))}
                className={selectClass}
              >
                <option value="">All Statuses</option>
                {lookups?.propertyStatuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-country" className="mb-1 block text-xs font-medium text-fg-muted">
                Country
              </label>
              <select
                id="filter-country"
                value={draft.countryId}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    countryId: e.target.value,
                    regionId: "",
                    areaId: "",
                    postcodeId: "",
                  }))
                }
                className={selectClass}
              >
                <option value="">All Countries</option>
                {lookups?.countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-area" className="mb-1 block text-xs font-medium text-fg-muted">
                Area
              </label>
              <select
                id="filter-area"
                value={draft.regionId}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    regionId: e.target.value,
                    areaId: "",
                    postcodeId: "",
                  }))
                }
                className={selectClass}
              >
                <option value="">All Areas</option>
                {filteredRegions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-town" className="mb-1 block text-xs font-medium text-fg-muted">
                Town
              </label>
              <select
                id="filter-town"
                value={draft.areaId}
                onChange={(e) => {
                  const areaId = e.target.value;
                  const town = lookups?.towns.find((t) => String(t.id) === areaId);
                  const inferredRegion =
                    town && !draft.regionId && town.regionIds.length === 1 ? String(town.regionIds[0]) : draft.regionId;
                  setDraft((d) => ({
                    ...d,
                    regionId: inferredRegion,
                    areaId,
                    postcodeId: "",
                  }));
                }}
                className={selectClass}
              >
                <option value="">All Towns</option>
                {filteredTowns.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-postcode" className="mb-1 block text-xs font-medium text-fg-muted">
                Postcode
              </label>
              <select
                id="filter-postcode"
                value={draft.postcodeId}
                onChange={(e) => {
                  const postcodeId = e.target.value;
                  const pc = lookups?.postcodes.find((p) => String(p.id) === postcodeId);
                  setDraft((d) => ({
                    ...d,
                    postcodeId,
                    countryId: pc ? String(pc.countryId) : d.countryId,
                    regionId: pc ? String(pc.regionId) : d.regionId,
                    areaId: pc ? String(pc.areaId) : d.areaId,
                  }));
                }}
                className={selectClass}
              >
                <option value="">All Postcodes</option>
                {filteredPostcodes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-min-price" className="mb-1 block text-xs font-medium text-fg-muted">
                Min Price (€)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                step={1000}
                placeholder="e.g. 50000"
                value={draft.minPrice}
                onChange={(e) => setDraft((d) => ({ ...d, minPrice: e.target.value }))}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="filter-max-price" className="mb-1 block text-xs font-medium text-fg-muted">
                Max Price (€)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                step={1000}
                placeholder="e.g. 500000"
                value={draft.maxPrice}
                onChange={(e) => setDraft((d) => ({ ...d, maxPrice: e.target.value }))}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="filter-bedrooms" className="mb-1 block text-xs font-medium text-fg-muted">
                Bedrooms
              </label>
              <select
                id="filter-bedrooms"
                value={draft.minBedrooms}
                onChange={(e) => setDraft((d) => ({ ...d, minBedrooms: e.target.value }))}
                className={selectClass}
              >
                <option value="">Any</option>
                <option value="1">1+ bedrooms</option>
                <option value="2">2+ bedrooms</option>
                <option value="3">3+ bedrooms</option>
                <option value="4">4+ bedrooms</option>
                <option value="5">5+ bedrooms</option>
              </select>
            </div>

            <div>
              <label htmlFor="filter-bathrooms" className="mb-1 block text-xs font-medium text-fg-muted">
                Bathrooms
              </label>
              <select
                id="filter-bathrooms"
                value={draft.minBathrooms}
                onChange={(e) => setDraft((d) => ({ ...d, minBathrooms: e.target.value }))}
                className={selectClass}
              >
                <option value="">Any</option>
                <option value="1">1+ bathrooms</option>
                <option value="2">2+ bathrooms</option>
                <option value="3">3+ bathrooms</option>
                <option value="4">4+ bathrooms</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-xs text-fg-muted">
              {draftCount > 0 ? `${draftCount} filter${draftCount === 1 ? "" : "s"} selected` : "No filters selected"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDraft(EMPTY_PROPERTY_FILTERS);
                  onReset();
                }}
              >
                Reset Filters
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onApply(draft)}
              >
                Apply Filters
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
