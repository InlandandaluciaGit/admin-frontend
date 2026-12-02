"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import type { NamedLookup } from "@/types/propertyForm";

interface PropertyFeaturesTabProps {
  features: NamedLookup[];
  selectedFeatureIds: number[];
  onToggleFeature: (featureId: number) => void;
}

const FEATURE_GROUPS: Array<{ title: string; keywords: string[] }> = [
  {
    title: "Outdoor, Pool & Gardens",
    keywords: [
      "pool",
      "garden",
      "terrace",
      "patio",
      "bbq",
      "barbecue",
      "sun",
      "fruit",
      "tree",
      "orchard",
      "well",
      "stable",
      "view",
    ],
  },
  {
    title: "Interior & Living Spaces",
    keywords: [
      "kitchen",
      "lounge",
      "diner",
      "dining",
      "laundry",
      "utility",
      "study",
      "en suite",
      "toilet",
      "guest",
      "apartment",
      "level",
      "spacious",
      "fireplace",
      "marble",
      "furnished",
      "fitting",
      "jacuzzi",
      "bar",
    ],
  },
  {
    title: "Climate, Utilities & Tech",
    keywords: ["air conditioning", "heating", "solar", "glazing", "internet", "satellite"],
  },
  {
    title: "Parking, Storage & Security",
    keywords: ["garage", "parking", "car port", "storage", "security", "alarm", "entry", "safe"],
  },
  {
    title: "Property Profile & Condition",
    keywords: [
      "detached",
      "amenities",
      "transport",
      "character",
      "charm",
      "immaculate",
      "renovated",
      "renovation",
      "updating",
      "standards",
      "investment",
      "rental",
      "rent to buy",
      "b&b",
      "family",
      "country",
      "sought after",
    ],
  },
];

function classifyFeature(name: string): string {
  const lower = name.toLowerCase();
  for (const group of FEATURE_GROUPS) {
    if (group.keywords.some((kw) => lower.includes(kw))) {
      return group.title;
    }
  }
  return "Additional Features";
}

export function PropertyFeaturesTab({
  features,
  selectedFeatureIds,
  onToggleFeature,
}: PropertyFeaturesTabProps) {
  const [search, setSearch] = useState("");
  const [selectedOnly, setSelectedOnly] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedFeatureIds), [selectedFeatureIds]);

  const groupedFeatures = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = features.filter((f) => {
      if (selectedOnly && !selectedSet.has(f.id)) return false;
      if (q && !f.name.toLowerCase().includes(q)) return false;
      return true;
    });

    const buckets = new Map<string, NamedLookup[]>();
    for (const g of FEATURE_GROUPS) buckets.set(g.title, []);
    buckets.set("Additional Features", []);

    for (const feat of filtered) {
      const cat = classifyFeature(feat.name);
      buckets.get(cat)?.push(feat);
    }

    return Array.from(buckets.entries())
      .map(([title, items]) => ({ title, items }))
      .filter((g) => g.items.length > 0);
  }, [features, search, selectedOnly, selectedSet]);

  return (
    <div className="space-y-6 pt-2">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-[15px] font-bold tracking-tight text-fg">Property Features</h3>
          <Badge tone="neutral">{selectedFeatureIds.length} selected</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Icon name="search" size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-subtle" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter features..."
              className="h-9 w-52 rounded-lg border border-border-strong bg-surface pr-3 pl-8 text-xs text-fg placeholder:text-fg-subtle focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            />
          </div>

          <button
            type="button"
            onClick={() => setSelectedOnly((v) => !v)}
            className={cn(
              "h-9 rounded-lg border px-3 text-xs font-semibold transition-colors",
              selectedOnly
                ? "border-brand-600 bg-brand-50 text-brand-700"
                : "border-border-strong bg-surface text-fg-muted hover:bg-surface-muted hover:text-fg",
            )}
          >
            {selectedOnly ? "Showing Selected" : "Show Selected Only"}
          </button>
        </div>
      </div>

      {/* Categorised groups */}
      {groupedFeatures.length === 0 ? (
        <p className="py-8 text-center text-sm text-fg-muted">No features match the current filter.</p>
      ) : (
        <div className="divide-y divide-border">
          {groupedFeatures.map((group) => {
            const selectedInGroup = group.items.filter((f) => selectedSet.has(f.id)).length;
            return (
              <section key={group.title} className="py-5 first:pt-0 last:pb-0">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold tracking-wide text-fg-muted uppercase">{group.title}</h4>
                  <span className="text-xs text-fg-subtle tabular-nums">
                    {selectedInGroup} / {group.items.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.items.map((feat) => {
                    const checked = selectedSet.has(feat.id);
                    return (
                      <label
                        key={feat.id}
                        className={cn(
                          "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors",
                          checked
                            ? "border-brand-400 bg-brand-50/60 text-fg"
                            : "border-border bg-surface text-fg-muted hover:border-border-strong hover:bg-surface-muted/50",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleFeature(feat.id)}
                          className="size-4 shrink-0 rounded border-border-strong accent-brand-600 focus:ring-brand-500"
                        />
                        <span className="min-w-0 flex-1 truncate font-medium text-fg">{feat.name}</span>
                      </label>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
