"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dropdown, type DropdownItem } from "@/components/ui/Dropdown";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { fetchAdminPropertiesList, fetchPropertyLookups, searchVendors } from "@/services/propertyForm.service";
import type {
  AdminPropertyListFilters,
  AdminPropertyListItem,
  AdminPropertyListResponse,
  AdminPropertySortBy,
  AdminPropertySortDir,
  PropertyLookups,
} from "@/types/propertyForm";
import {
  countActiveFilters,
  EMPTY_PROPERTY_FILTERS,
  PropertyAdvancedFiltersPanel,
} from "./PropertyAdvancedFiltersPanel";
import { PropertyStatusBadge } from "./PropertyStatusBadge";

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.inlandandalucia.com").replace(/\/$/, "");

const euroFmt = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const numFmt = new Intl.NumberFormat("en-GB");

function formatLastUpdated(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "—", time: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: "—", time: "" };
  return {
    date: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }),
  };
}

function PropertyThumbnail({ url, alt }: { url: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!url || failed) {
    return (
      <div
        className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-fg-subtle"
        aria-hidden="true"
      >
        <Icon name="image" size={18} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-11 w-16 shrink-0 rounded-lg border border-border bg-surface-muted object-cover"
    />
  );
}

function buildPaginationSequence(current: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(totalPages - 1, current + 1);

  if (left > 2) pages.push("ellipsis");
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export function ManagePropertiesModule() {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [lookups, setLookups] = useState<PropertyLookups | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<AdminPropertyListFilters>(EMPTY_PROPERTY_FILTERS);
  const [sortBy, setSortBy] = useState<AdminPropertySortBy>("lastUpdated");
  const [sortDir, setSortDir] = useState<AdminPropertySortDir>("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [remote, setRemote] = useState<{ key: string; response: AdminPropertyListResponse } | null>(null);
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const requestKey = useMemo(
    () =>
      JSON.stringify({
        q: debouncedSearch,
        filters,
        sortBy,
        sortDir,
        page,
        pageSize,
        reloadTick,
      }),
    [debouncedSearch, filters, sortBy, sortDir, page, pageSize, reloadTick],
  );

  useEffect(() => {
    let active = true;
    fetchPropertyLookups()
      .then((res) => {
        if (active) setLookups(res);
      })
      .catch(() => {});
    // Warm vendor directory in background so opening Add/Edit Property is instantaneous.
    void searchVendors("").catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  // Debounce search input (300ms) while preserving active filters
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== next) setPage(1);
        return next;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    fetchAdminPropertiesList(
      {
        q: debouncedSearch,
        filters,
        sortBy,
        sortDir,
        page,
        pageSize,
      },
      controller.signal,
    )
      .then((res) => {
        setRemote({ key: requestKey, response: res });
        setErrorState(null);
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name === "AbortError") return;
        setErrorState({
          key: requestKey,
          message: err instanceof Error ? err.message : "Failed to load property listings.",
        });
      });

    return () => controller.abort();
    // requestKey encapsulates all query dependencies cleanly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const data = remote?.response ?? null;
  const error = errorState?.key === requestKey ? errorState.message : null;
  const loading = !remote && !error;
  const refreshing = Boolean(remote && remote.key !== requestKey && !error);

  const handleSort = useCallback(
    (column: AdminPropertySortBy) => {
      setPage(1);
      if (sortBy === column) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortBy(column);
        setSortDir(column === "lastUpdated" || column === "price" ? "desc" : "asc");
      }
    },
    [sortBy],
  );

  const handleApplyFilters = useCallback((next: AdminPropertyListFilters) => {
    setFilters(next);
    setPage(1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(EMPTY_PROPERTY_FILTERS);
    setPage(1);
  }, []);

  const handleResetAll = useCallback(() => {
    setSearchInput("");
    setDebouncedSearch("");
    setFilters(EMPTY_PROPERTY_FILTERS);
    setPage(1);
  }, []);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: keyof AdminPropertyListFilters; label: string }> = [];
    if (filters.propertyTypeId) {
      const name = lookups?.propertyTypes.find((x) => String(x.id) === filters.propertyTypeId)?.name ?? filters.propertyTypeId;
      chips.push({ key: "propertyTypeId", label: `Type: ${name}` });
    }
    if (filters.statusId) {
      const name = lookups?.propertyStatuses.find((x) => String(x.id) === filters.statusId)?.name ?? filters.statusId;
      chips.push({ key: "statusId", label: `Status: ${name}` });
    }
    if (filters.countryId) {
      const name = lookups?.countries.find((x) => String(x.id) === filters.countryId)?.name ?? filters.countryId;
      chips.push({ key: "countryId", label: `Country: ${name}` });
    }
    if (filters.regionId) {
      const name = lookups?.regions.find((x) => String(x.id) === filters.regionId)?.name ?? filters.regionId;
      chips.push({ key: "regionId", label: `Area: ${name}` });
    }
    if (filters.areaId) {
      const name = lookups?.towns.find((x) => String(x.id) === filters.areaId)?.name ?? filters.areaId;
      chips.push({ key: "areaId", label: `Town: ${name}` });
    }
    if (filters.postcodeId) {
      const code = lookups?.postcodes.find((x) => String(x.id) === filters.postcodeId)?.code ?? filters.postcodeId;
      chips.push({ key: "postcodeId", label: `Postcode: ${code}` });
    }
    if (filters.minPrice.trim()) chips.push({ key: "minPrice", label: `Min: €${filters.minPrice}` });
    if (filters.maxPrice.trim()) chips.push({ key: "maxPrice", label: `Max: €${filters.maxPrice}` });
    if (filters.minBedrooms) chips.push({ key: "minBedrooms", label: `${filters.minBedrooms}+ Beds` });
    if (filters.minBathrooms) chips.push({ key: "minBathrooms", label: `${filters.minBathrooms}+ Baths` });
    return chips;
  }, [filters, lookups]);

  const activeFilterCount = countActiveFilters(filters);
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const currentPage = data?.page ?? page;
  const startRow = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRow = total === 0 ? 0 : startRow + (data?.items.length ?? 0) - 1;
  const pageSequence = useMemo(() => buildPaginationSequence(currentPage, totalPages), [currentPage, totalPages]);

  const thSortButton = (label: string, col: AdminPropertySortBy) => {
    const active = sortBy === col;
    return (
      <button
        type="button"
        onClick={() => handleSort(col)}
        className={cn(
          "inline-flex items-center gap-1 text-xs font-semibold transition-colors hover:text-fg",
          active ? "text-brand-600" : "text-fg-muted",
        )}
      >
        <span>{label}</span>
        {active ? <span className="text-[11px]">{sortDir === "asc" ? "↑" : "↓"}</span> : null}
      </button>
    );
  };

  const buildRowActions = (row: AdminPropertyListItem): DropdownItem[] => [
    {
      id: "view",
      label: "View",
      icon: "eye",
      onSelect: () => router.push(`/properties/${row.propertyId}`),
    },
    {
      id: "edit",
      label: "Edit",
      icon: "pencil",
      onSelect: () => router.push(`/properties/add?id=${row.propertyId}`),
    },
    ...(row.display && row.propertyRef
      ? [
          {
            id: "public",
            label: "Website",
            icon: "externalLink" as const,
            onSelect: () =>
              window.open(
                `${PUBLIC_SITE_URL}/properties/${encodeURIComponent(row.propertyRef)}`,
                "_blank",
                "noopener,noreferrer",
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-5 pb-8">
      {/* Header Row matching reference: Title + Subtitle left, compact Search icon / expandable input + Filters icon + Add Property button right */}
      <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-fg">Manage Properties</h1>
          <p className="mt-0.5 text-sm font-normal text-fg-muted">View, search and manage property listings.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Expandable Search Control: compact icon by default, expands inline on click */}
          <div className={cn("flex items-center", searchOpen ? "w-full sm:w-auto" : "w-auto")}>
            {searchOpen ? (
              <div className="relative flex w-full items-center sm:w-auto">
                <Icon
                  name="search"
                  size={16}
                  className="pointer-events-none absolute left-3 text-fg-subtle"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setSearchOpen(false);
                  }}
                  placeholder="Search by property reference, title or location..."
                  aria-label="Search properties"
                  className="h-10 w-full rounded-lg border border-border-strong bg-surface pr-16 pl-9 text-sm text-fg placeholder:text-fg-subtle shadow-xs transition-all focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 sm:w-72 md:w-80"
                />
                <div className="absolute right-1.5 flex items-center gap-0.5">
                  {searchInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setDebouncedSearch("");
                        setPage(1);
                        searchInputRef.current?.focus();
                      }}
                      title="Clear search"
                      aria-label="Clear search"
                      className="rounded px-1.5 py-0.5 text-[11px] font-medium text-fg-muted hover:bg-surface-muted hover:text-fg"
                    >
                      Clear
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setSearchOpen(false)}
                    title="Collapse search"
                    aria-label="Collapse search"
                    className="rounded p-1 text-fg-subtle hover:bg-surface-muted hover:text-fg"
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-expanded={false}
                aria-label="Open property search"
                title={debouncedSearch ? `Searching: "${debouncedSearch}"` : "Search properties"}
                className={cn(
                  "relative flex size-10 items-center justify-center rounded-lg border bg-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40",
                  debouncedSearch
                    ? "border-brand-300 bg-brand-50 text-brand-600 hover:bg-brand-100"
                    : "border-border-strong text-fg-muted hover:bg-surface-muted hover:text-fg",
                )}
              >
                <Icon name="search" size={18} />
                {debouncedSearch ? (
                  <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand-600" aria-hidden="true" />
                ) : null}
              </button>
            )}
          </div>

          {/* Compact Advanced Filters Icon Button */}
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-label="Toggle advanced filters"
            title="Advanced Filters"
            className={cn(
              "relative flex size-10 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40",
              filtersOpen || activeFilterCount > 0
                ? "border-brand-300 bg-brand-50 text-brand-600 hover:bg-brand-100"
                : "border-border-strong bg-surface text-fg-muted hover:bg-surface-muted hover:text-fg",
            )}
          >
            <Icon name="sliders" size={18} />
            {activeFilterCount > 0 ? (
              <span className="absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white shadow-xs">
                {activeFilterCount}
              </span>
            ) : null}
          </button>

          {/* Primary Add New CTA */}
          <Link
            href="/properties/add"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
          >
            Add New
          </Link>
        </div>
      </header>

      {/* Expandable Advanced Filter Card below page toolbar */}
      <PropertyAdvancedFiltersPanel
        open={filtersOpen}
        lookups={lookups}
        filters={filters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        onClose={() => setFiltersOpen(false)}
      />

      {/* Active Search / Filter Indicator Bar (when collapsed so admin always sees active state) */}
      {(debouncedSearch || activeFilterChips.length > 0) ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-fg-muted">Active criteria:</span>
          {debouncedSearch ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setDebouncedSearch("");
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 font-medium text-brand-700 hover:bg-brand-100"
            >
              <span>Search: &ldquo;{debouncedSearch}&rdquo;</span>
              <Icon name="close" size={12} />
            </button>
          ) : null}
          {activeFilterChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => {
                setFilters((prev) => ({ ...prev, [chip.key]: "" }));
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 font-medium text-brand-700 hover:bg-brand-100"
            >
              <span>{chip.label}</span>
              <Icon name="close" size={12} />
            </button>
          ))}
          <button
            type="button"
            onClick={handleResetAll}
            className="ml-1 font-medium text-fg-muted underline-offset-2 hover:text-fg hover:underline"
          >
            Reset all
          </button>
        </div>
      ) : null}

      {error ? (
        <Alert tone="error" title="Could not load properties">
          <p>{error}</p>
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => setReloadTick((t) => t + 1)}>
            Retry
          </Button>
        </Alert>
      ) : null}

      {/* Property Listing Table Card */}
      <div className="min-w-0 rounded-xl border border-border bg-surface shadow-card">
        {loading && !data ? (
          <GlobalLoader variant="content" className="py-16" />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No properties match your criteria"
            description={
              debouncedSearch || activeFilterCount > 0
                ? "Try clearing your search or adjusting the active filters."
                : "No properties are available in the database yet."
            }
            className="py-14"
            action={
              debouncedSearch || activeFilterCount > 0 ? (
                <Button variant="secondary" size="sm" onClick={handleResetAll}>
                  Reset Search & Filters
                </Button>
              ) : (
                <Link
                  href="/properties/add"
                  className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-3.5 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  Add New
                </Link>
              )
            }
          />
        ) : (
          <>
            {/* Mobile Card Layout (< md) */}
            <div className={cn("divide-y divide-border md:hidden transition-opacity", refreshing && "opacity-60")}>
              {(data?.items ?? []).map((row, rowIndex) => {
                const updated = formatLastUpdated(row.lastUpdated);
                const hasReduction =
                  row.originalPrice !== null &&
                  row.publicPrice !== null &&
                  row.originalPrice > row.publicPrice &&
                  row.publicPrice > 0;
                const moreItems = buildRowActions(row);

                return (
                  <div key={row.propertyId} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <PropertyThumbnail url={row.thumbnailUrl} alt={row.title} />
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-sm font-semibold text-fg">{row.title}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md border border-brand-200/80 bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-600">
                              Ref: {row.propertyRef}
                            </span>
                            <PropertyStatusBadge status={row.status} statusId={row.statusId} />
                          </div>
                        </div>
                      </div>

                      <Dropdown
                        align="right"
                        size="sm"
                        vertical={rowIndex >= (data?.items.length ?? 0) - 2 && (data?.items.length ?? 0) > 2 ? "top" : "bottom"}
                        triggerLabel={`Actions for ${row.propertyRef}`}
                        triggerClassName="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-surface text-fg transition-colors hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-700"
                        trigger={<Icon name="moreVertical" size={17} strokeWidth={2.2} />}
                        items={moreItems}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-surface-muted/40 px-3 py-2.5 text-xs">
                      <div>
                        <span className="text-fg-subtle">Price: </span>
                        {row.publicPrice !== null && row.publicPrice > 0 ? (
                          <span className="font-bold text-brand-600 tabular-nums">
                            {euroFmt.format(row.publicPrice)}
                            {hasReduction ? (
                              <span className="ml-1.5 font-normal text-fg-subtle line-through">
                                {euroFmt.format(row.originalPrice!)}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="text-fg-subtle">—</span>
                        )}
                      </div>
                      <div>
                        <span className="text-fg-subtle">Type: </span>
                        <span className="font-medium text-fg">{row.propertyType}</span>
                      </div>
                      <div className="truncate">
                        <span className="text-fg-subtle">Location: </span>
                        <span className="font-medium text-fg">{[row.town, row.area].filter(Boolean).join(", ") || "—"}</span>
                      </div>
                      <div className="tabular-nums">
                        <span className="text-fg-subtle">Beds / Baths: </span>
                        <span className="font-medium text-fg">
                          {row.bedrooms} / {row.bathrooms}
                        </span>
                      </div>
                      <div className="col-span-2 text-[11px] text-fg-muted tabular-nums">
                        Updated {updated.date}
                        {updated.time ? ` · ${updated.time}` : ""}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet & Desktop Table (md+) */}
            <div
              className={cn(
                "hidden md:block w-full overflow-x-auto pb-1 transition-opacity",
                (data?.items.length ?? 0) <= 2 && "min-h-[190px]",
                refreshing && "opacity-60",
              )}
            >
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-muted/70 text-left">
                    <th scope="col" className="sticky top-0 z-10 rounded-tl-xl bg-surface-muted/95 px-4 py-3.5 text-xs font-semibold text-fg-muted backdrop-blur-xs xl:px-5">
                      Property
                    </th>
                    <th scope="col" className="sticky top-0 z-10 bg-surface-muted/95 px-3 py-3.5 backdrop-blur-xs xl:px-3.5">
                      {thSortButton("Property Type", "propertyType")}
                    </th>
                    <th scope="col" className="sticky top-0 z-10 bg-surface-muted/95 px-3 py-3.5 backdrop-blur-xs xl:px-3.5">
                      {thSortButton("Location", "location")}
                    </th>
                    <th scope="col" className="sticky top-0 z-10 bg-surface-muted/95 px-3 py-3.5 backdrop-blur-xs xl:px-3.5">
                      {thSortButton("Price", "price")}
                    </th>
                    <th scope="col" className="sticky top-0 z-10 bg-surface-muted/95 px-3 py-3.5 backdrop-blur-xs xl:px-3.5">
                      {thSortButton("Beds / Baths", "beds")}
                    </th>
                    <th scope="col" className="sticky top-0 z-10 bg-surface-muted/95 px-3 py-3.5 backdrop-blur-xs xl:px-3.5">
                      {thSortButton("Status", "status")}
                    </th>
                    <th scope="col" className="sticky top-0 z-10 bg-surface-muted/95 px-3 py-3.5 backdrop-blur-xs xl:px-3.5">
                      {thSortButton("Last Updated", "lastUpdated")}
                    </th>
                    <th scope="col" className="sticky top-0 z-10 rounded-tr-xl bg-surface-muted/95 px-3 py-3.5 text-center text-xs font-semibold text-fg-muted backdrop-blur-xs xl:px-4">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border">
                  {(data?.items ?? []).map((row, rowIndex) => {
                    const updated = formatLastUpdated(row.lastUpdated);
                    const hasReduction =
                      row.originalPrice !== null &&
                      row.publicPrice !== null &&
                      row.originalPrice > row.publicPrice &&
                      row.publicPrice > 0;

                    const moreItems = buildRowActions(row);

                    return (
                      <tr key={row.propertyId} className="transition-colors hover:bg-surface-muted/40">
                        {/* 1. Property: thumbnail, title, Ref badge */}
                        <td className="px-4 py-3.5 xl:px-5">
                          <div className="flex items-center gap-3">
                            <PropertyThumbnail url={row.thumbnailUrl} alt={row.title} />
                            <div className="min-w-0 max-w-[180px] xl:max-w-[250px]">
                              <p className="truncate text-[13.5px] font-semibold text-fg" title={row.title}>
                                {row.title}
                              </p>
                              <span className="mt-1 inline-flex items-center rounded-md border border-brand-200/80 bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-600">
                                Ref: {row.propertyRef}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 2. Property Type */}
                        <td className="px-3 py-3.5 whitespace-nowrap xl:px-3.5">
                          <span className="text-[13px] font-medium text-fg">{row.propertyType}</span>
                        </td>

                        {/* 3. Location */}
                        <td className="px-3 py-3.5 xl:px-3.5">
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-fg">{row.town || "—"}</p>
                            <p className="truncate text-xs font-normal text-fg-muted">{row.area || row.postcode || ""}</p>
                          </div>
                        </td>

                        {/* 4. Price */}
                        <td className="px-3 py-3.5 whitespace-nowrap xl:px-3.5">
                          {row.publicPrice !== null && row.publicPrice > 0 ? (
                            <div>
                              <p className="text-[14px] font-bold text-brand-600 tabular-nums">{euroFmt.format(row.publicPrice)}</p>
                              {hasReduction ? (
                                <p className="text-xs font-normal text-fg-subtle line-through tabular-nums">
                                  {euroFmt.format(row.originalPrice!)}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-fg-subtle">—</span>
                          )}
                        </td>

                        {/* 5. Beds / Baths */}
                        <td className="px-3 py-3.5 whitespace-nowrap xl:px-3.5">
                          <div className="flex items-center gap-3 text-[13px] font-medium text-fg tabular-nums">
                            <span className="inline-flex items-center gap-1.5" title="Bedrooms">
                              <Icon name="bed" size={15} className="text-brand-500" />
                              <span>{row.bedrooms}</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5" title="Bathrooms">
                              <Icon name="bath" size={15} className="text-brand-500" />
                              <span>{row.bathrooms}</span>
                            </span>
                          </div>
                        </td>

                        {/* 6. Status */}
                        <td className="px-3 py-3.5 whitespace-nowrap xl:px-3.5">
                          <PropertyStatusBadge status={row.status} statusId={row.statusId} />
                        </td>

                        {/* 7. Last Updated */}
                        <td className="px-3 py-3.5 whitespace-nowrap tabular-nums xl:px-3.5">
                          <p className="text-[13px] font-medium text-fg">{updated.date}</p>
                          {updated.time ? <p className="text-xs font-normal text-fg-muted">{updated.time}</p> : null}
                        </td>

                        {/* 8. Actions: 3-dot dropdown menu */}
                        <td className="px-3 py-3.5 text-center xl:px-4">
                          <div className="inline-flex justify-center">
                            <Dropdown
                              align="right"
                              size="sm"
                              vertical={rowIndex >= (data?.items.length ?? 0) - 2 && (data?.items.length ?? 0) > 2 ? "top" : "bottom"}
                              triggerLabel={`Actions for ${row.propertyRef}`}
                              triggerClassName="flex size-8 items-center justify-center rounded-lg border border-border-strong bg-surface text-fg transition-colors hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-700"
                              trigger={<Icon name="moreVertical" size={17} strokeWidth={2.2} />}
                              items={moreItems}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-border bg-surface px-4 py-3.5 text-xs text-fg-muted sm:px-5">
              <span>
                Showing <strong className="font-semibold text-fg tabular-nums">{numFmt.format(startRow)}</strong> –{" "}
                <strong className="font-semibold text-fg tabular-nums">{numFmt.format(endRow)}</strong> of{" "}
                <strong className="font-semibold text-fg tabular-nums">{numFmt.format(total)}</strong> properties
              </span>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5">
                  <span className="sr-only">Rows per page</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    aria-label="Properties per page"
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs font-medium text-fg focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                  >
                    <option value={10}>10 per page</option>
                    <option value={25}>25 per page</option>
                    <option value={50}>50 per page</option>
                  </select>
                </label>

                <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage <= 1 || refreshing}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-fg-muted transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon name="chevronLeft" size={15} />
                  </button>

                  {pageSequence.map((entry, idx) =>
                    entry === "ellipsis" ? (
                      <span key={`e-${idx}`} className="px-1.5 text-fg-subtle">
                        ...
                      </span>
                    ) : (
                      <button
                        key={entry}
                        type="button"
                        disabled={refreshing}
                        onClick={() => setPage(entry)}
                        aria-current={entry === currentPage ? "page" : undefined}
                        className={cn(
                          "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold tabular-nums transition-colors",
                          entry === currentPage
                            ? "bg-brand-600 text-white shadow-xs"
                            : "border border-border bg-surface text-fg hover:bg-surface-muted",
                        )}
                      >
                        {entry}
                      </button>
                    ),
                  )}

                  <button
                    type="button"
                    disabled={currentPage >= totalPages || refreshing}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-fg-muted transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon name="chevronRight" size={15} />
                  </button>
                </nav>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
