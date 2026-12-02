"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClassName } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { Icon } from "@/components/ui/Icon";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { cn } from "@/lib/cn";
import {
  fetchPropertyById,
  fetchPropertyDocuments,
  fetchPropertyHistory,
  fetchPropertyImages,
  fetchPropertyLookups,
  fetchPropertyRatings,
  getPropertyDocumentUrl,
} from "@/services/propertyForm.service";
import type {
  AdminPropertyDetail,
  PropertyDocumentItem,
  PropertyEvaluationResponse,
  PropertyHistoryItem,
  PropertyImageItem,
  PropertyLookups,
} from "@/types/propertyForm";
import { PropertyStatusBadge } from "./PropertyStatusBadge";

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.inlandandalucia.com").replace(/\/$/, "");
const euroFmt = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const euroFeeFmt = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const datePart = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  if (!withTime) return datePart;
  return `${datePart}, ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}`;
}

type DetailSectionTab = "overview" | "descriptions" | "features" | "documents" | "history" | "ratings";

export function PropertyDetailModule({ propertyId }: { propertyId: number }) {
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [detail, setDetail] = useState<AdminPropertyDetail | null>(null);
  const [lookups, setLookups] = useState<PropertyLookups | null>(null);
  const [images, setImages] = useState<PropertyImageItem[]>([]);
  const [documents, setDocuments] = useState<PropertyDocumentItem[]>([]);
  const [history, setHistory] = useState<PropertyHistoryItem[]>([]);
  const [ratings, setRatings] = useState<PropertyEvaluationResponse | null>(null);

  const [activeTab, setActiveTab] = useState<DetailSectionTab>("overview");
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activeLangId, setActiveLangId] = useState<number | null>(null);

  useEscapeKey(() => setLightboxUrl(null), Boolean(lightboxUrl));

  const loading = loadedId !== propertyId && !error;

  useEffect(() => {
    if (!Number.isInteger(propertyId) || propertyId <= 0) return;
    let active = true;
    Promise.all([
      fetchPropertyById(propertyId),
      fetchPropertyLookups(),
      fetchPropertyImages(propertyId).catch(() => ({ images: [] as PropertyImageItem[] })),
      fetchPropertyDocuments(propertyId).catch(() => null),
      fetchPropertyHistory(propertyId).catch(() => ({ items: [] as PropertyHistoryItem[] })),
      fetchPropertyRatings(propertyId).catch(() => null),
    ])
      .then(([prop, lkp, imgRes, docsRes, histRes, rateRes]) => {
        if (!active) return;
        setDetail(prop);
        setLookups(lkp);
        setImages(imgRes.images ?? []);
        setDocuments(docsRes?.documents ?? []);
        setHistory(histRes.items ?? []);
        setRatings(rateRes);
        setSelectedImageIdx(0);
        setFailedImages({});
        setActiveLangId(prop.descriptions[0]?.languageId ?? lkp.languages[0]?.id ?? 1);
        setError(null);
        setLoadedId(propertyId);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load property details.");
        setLoadedId(propertyId);
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  const resolved = useMemo(() => {
    if (!detail || !lookups) return null;
    const findName = (arr: Array<{ id: number; name: string }>, id: number) =>
      arr.find((x) => x.id === id)?.name || null;

    const propertyType = findName(lookups.propertyTypes, detail.propertyTypeId) || "Property";
    const status = findName(lookups.propertyStatuses, detail.statusId) || "Unknown";
    const country = findName(lookups.countries, detail.countryId) || "—";
    const area = findName(lookups.regions, detail.regionId) || "—";
    const town = findName(lookups.towns, detail.areaId) || "—";
    const postcode = lookups.postcodes.find((p) => p.id === detail.postcodeId)?.code || "—";
    const locationSetting = findName(lookups.locations, detail.locationId) || "Not Specified";
    const views = findName(lookups.views, detail.viewsId) || "Not Specified";
    const listedBy = findName(lookups.listedBy, detail.listedByContactId) || "—";
    const agent = findName(lookups.agents, detail.agentId) || "—";
    const partner = findName(lookups.partners, detail.partnerId) || "—";
    const lawyer = findName(lookups.lawyers, detail.vendorLawyerId) || "—";

    const enDesc = detail.descriptions.find((d) => d.languageId === 1);
    const title =
      enDesc?.shortDescription?.trim() ||
      (town !== "—" ? `${propertyType} in ${town}` : propertyType);

    const featureNames = detail.featureIds
      .map((fid) => lookups.features.find((f) => f.id === fid)?.name)
      .filter((x): x is string => Boolean(x));

    return {
      propertyType,
      status,
      country,
      area,
      town,
      postcode,
      locationSetting,
      views,
      listedBy,
      agent,
      partner,
      lawyer,
      title,
      featureNames,
    };
  }, [detail, lookups]);

  if (!Number.isInteger(propertyId) || propertyId <= 0) {
    return (
      <Alert tone="error" title="Invalid property ID">
        <p>The requested property identifier is invalid.</p>
      </Alert>
    );
  }

  if (loading) return <GlobalLoader variant="content" />;

  if (error || !detail || !lookups || !resolved) {
    return (
      <div className="space-y-4">
        <Alert tone="error" title="Unable to load property">
          <p>{error || "Property not found."}</p>
        </Alert>
        <Link href="/properties" className={buttonClassName({ variant: "secondary", size: "md" })}>
          Back
        </Link>
      </div>
    );
  }

  const activeImage = images[selectedImageIdx] ?? images[0] ?? null;
  const hasReduction =
    detail.originalPrice !== null &&
    detail.publicPrice !== null &&
    detail.originalPrice > detail.publicPrice &&
    detail.publicPrice > 0;

  const currentLangDesc =
    detail.descriptions.find((d) => d.languageId === activeLangId) ?? detail.descriptions[0] ?? null;

  return (
    <div className="flex flex-1 flex-col gap-5 pb-10">
      {/* Clean Page Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">Ref: {detail.propertyRef}</Badge>
            <PropertyStatusBadge status={resolved.status} statusId={detail.statusId} />
            <Badge tone="neutral">{resolved.propertyType}</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-[26px]">{resolved.title}</h1>
          <p className="text-sm text-fg-muted">
            {[resolved.town !== "—" ? resolved.town : null, resolved.area !== "—" ? resolved.area : null, resolved.postcode !== "—" ? resolved.postcode : null]
              .filter(Boolean)
              .join(" · ") || "Location not specified"}
            {detail.lastUpdated ? ` · Updated ${formatDate(detail.lastUpdated, true)}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {detail.display && detail.propertyRef ? (
            <a
              href={`${PUBLIC_SITE_URL}/properties/${encodeURIComponent(detail.propertyRef)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassName({ variant: "secondary", size: "md" })}
            >
              Website
            </a>
          ) : null}
          <Link
            href={`/properties/add?id=${detail.propertyId}`}
            className={buttonClassName({ variant: "primary", size: "md" })}
          >
            Edit Property
          </Link>
          <Link href="/properties" className={buttonClassName({ variant: "secondary", size: "md" })}>
            Back
          </Link>
        </div>
      </header>

      {/* Media & Key Facts Overview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Gallery Card */}
        <section className="overflow-hidden rounded-xl border border-border bg-surface p-4 shadow-card">
          {activeImage && !failedImages[activeImage.url] ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setLightboxUrl(activeImage.url)}
                className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-surface-muted focus:outline-none"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeImage.url}
                  alt={activeImage.fileName}
                  onError={() => setFailedImages((prev) => ({ ...prev, [activeImage.url]: true }))}
                  className="size-full object-cover"
                />
                <span className="absolute right-3 bottom-3 rounded-md bg-brand-950/75 px-2.5 py-1 text-xs font-semibold text-white">
                  Photo {selectedImageIdx + 1} of {images.length}
                </span>
              </button>

              {images.length > 1 ? (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {images.map((img, i) => (
                    <button
                      key={img.index}
                      type="button"
                      onClick={() => setSelectedImageIdx(i)}
                      className={cn(
                        "relative h-14 w-20 shrink-0 overflow-hidden rounded-md border bg-surface-muted transition-all",
                        i === selectedImageIdx ? "border-brand-600 ring-2 ring-brand-200" : "border-border opacity-75 hover:opacity-100",
                      )}
                    >
                      {failedImages[img.url] ? (
                        <span className="flex size-full items-center justify-center text-fg-subtle">
                          <Icon name="image" size={14} />
                        </span>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={img.url}
                          alt={`Thumbnail ${img.index}`}
                          loading="lazy"
                          onError={() => setFailedImages((prev) => ({ ...prev, [img.url]: true }))}
                          className="size-full object-cover"
                        />
                      )}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-surface-muted/30 text-fg-subtle">
              <Icon name="image" size={28} />
              <span className="text-xs font-medium">No preview photos available ({detail.numPhotos ?? 0} registered)</span>
            </div>
          )}
        </section>

        {/* Key Metrics & Financials Card */}
        <section className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-card">
          <div className="space-y-5">
            <div className="border-b border-border pb-4">
              <p className="text-xs font-semibold tracking-wide text-fg-muted uppercase">Public Price</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <span className="text-2xl font-bold text-brand-700 tabular-nums">
                  {detail.publicPrice !== null && detail.publicPrice > 0 ? euroFmt.format(detail.publicPrice) : "Price on request"}
                </span>
                {hasReduction ? (
                  <span className="text-sm text-fg-subtle line-through tabular-nums">
                    {euroFmt.format(detail.originalPrice!)}
                  </span>
                ) : null}
              </div>
              {detail.vendorPriceNet !== null && detail.vendorPriceNet > 0 ? (
                <p className="mt-1 text-xs text-fg-muted tabular-nums">
                  Vendor Price (Net): <strong className="font-semibold text-fg">{euroFmt.format(detail.vendorPriceNet)}</strong>
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold text-fg-subtle uppercase">Bedrooms</p>
                <p className="mt-0.5 text-base font-bold text-fg tabular-nums">{detail.bedrooms}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-fg-subtle uppercase">Bathrooms</p>
                <p className="mt-0.5 text-base font-bold text-fg tabular-nums">{detail.bathrooms}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-fg-subtle uppercase">Year Built</p>
                <p className="mt-0.5 text-base font-bold text-fg tabular-nums">{detail.yearConstructed || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-fg-subtle uppercase">Build Size</p>
                <p className="mt-0.5 text-sm font-semibold text-fg tabular-nums">{detail.builtSqm ? `${detail.builtSqm} m²` : "—"}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-fg-subtle uppercase">Plot Size</p>
                <p className="mt-0.5 text-sm font-semibold text-fg tabular-nums">{detail.plotSqm ? `${detail.plotSqm} m²` : "—"}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-fg-subtle uppercase">Terrace / En Suite</p>
                <p className="mt-0.5 text-sm font-semibold text-fg tabular-nums">
                  {detail.terraceSqm || 0} / {detail.enSuiteSqm || 0} m²
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4 text-xs">
            <div>
              <p className="text-[11px] text-fg-subtle">Annual IBI</p>
              <p className="mt-0.5 font-semibold text-fg tabular-nums">
                {detail.annualIbi !== null && detail.annualIbi > 0 ? euroFeeFmt.format(detail.annualIbi) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-fg-subtle">Rubbish</p>
              <p className="mt-0.5 font-semibold text-fg tabular-nums">
                {detail.annualRubbish !== null && detail.annualRubbish > 0 ? euroFeeFmt.format(detail.annualRubbish) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-fg-subtle">Community</p>
              <p className="mt-0.5 font-semibold text-fg tabular-nums">
                {detail.communityFees !== null && detail.communityFees > 0 ? euroFeeFmt.format(detail.communityFees) : "—"}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Dedicated Tabbed Details */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        <div
          className="flex items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-border px-4 sm:px-6"
          role="tablist"
          aria-label="Property detail sections"
        >
          {(
            [
              { id: "overview", label: "Property Details" },
              { id: "descriptions", label: `Descriptions (${detail.descriptions.length})` },
              { id: "features", label: `Features (${resolved.featureNames.length})` },
              { id: "documents", label: `Documents (${documents.length})` },
              { id: "history", label: `History (${history.length})` },
              { id: "ratings", label: `Ratings (${ratings?.items.length ?? 0})` },
            ] as Array<{ id: DetailSectionTab; label: string }>
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "shrink-0 border-b-2 px-3.5 py-3 text-sm transition-colors whitespace-nowrap",
                  isActive
                    ? "border-brand-600 font-semibold text-brand-700"
                    : "border-transparent font-medium text-fg-muted hover:border-border-strong hover:text-fg",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 sm:p-6">
          {activeTab === "overview" ? (
            <div className="divide-y divide-border">
              <section className="grid grid-cols-1 gap-4 pb-6 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Country</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.country}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Area / Province</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.area}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Town</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.town}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Postcode</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.postcode}</p>
                </div>
                <div className="sm:col-span-2 lg:col-span-2">
                  <p className="text-xs font-semibold text-fg-subtle">Address</p>
                  <p className="mt-1 text-sm font-medium text-fg">{detail.address || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Location Setting</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.locationSetting}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Views</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.views}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Cadastral Ref</p>
                  <p className="mt-1 text-sm font-medium text-fg">{detail.cadastralRef || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">GPS Coordinates</p>
                  <p className="mt-1 text-sm font-medium text-fg tabular-nums">
                    {detail.latitude !== null && detail.longitude !== null ? `${detail.latitude}, ${detail.longitude}` : "—"}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold text-fg-subtle">Catastro / Reference Value</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-fg">{detail.catastroTaxValue || "—"}</p>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Vendor</p>
                  <p className="mt-1 text-sm font-medium text-fg">{detail.vendorName || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Listed By</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.listedBy}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Agent</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.agent}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Partner</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.partner}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Partner Reference</p>
                  <p className="mt-1 text-sm font-medium text-fg">{detail.propertyPartnerReference || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Vendor&apos;s Lawyer</p>
                  <p className="mt-1 text-sm font-medium text-fg">{resolved.lawyer}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">Door Key</p>
                  <p className="mt-1 text-sm font-medium text-fg">{detail.doorKey || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg-subtle">YouTube Video ID</p>
                  <p className="mt-1 text-sm font-medium text-fg">{detail.youtubeVideoId || "—"}</p>
                </div>
              </section>
            </div>
          ) : null}

          {activeTab === "descriptions" ? (
            detail.descriptions.length === 0 ? (
              <p className="py-6 text-center text-sm text-fg-muted">No descriptions recorded for this property.</p>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap gap-2 border-b border-border pb-4">
                  {detail.descriptions.map((d) => {
                    const lang = lookups.languages.find((l) => l.id === d.languageId);
                    const isSelected = currentLangDesc?.languageId === d.languageId;
                    return (
                      <button
                        key={d.languageId}
                        type="button"
                        onClick={() => setActiveLangId(d.languageId)}
                        className={cn(
                          "rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                          isSelected
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-border bg-surface text-fg-muted hover:bg-surface-muted",
                        )}
                      >
                        {lang ? `${lang.name} (${lang.code})` : `Language #${d.languageId}`}
                      </button>
                    );
                  })}
                </div>

                {currentLangDesc ? (
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-fg-subtle uppercase">Short Description</p>
                      <p className="mt-1 text-sm font-medium text-fg">{currentLangDesc.shortDescription || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-fg-subtle uppercase">Main Description</p>
                      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-fg-muted">
                        {currentLangDesc.mainDescription || "—"}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            )
          ) : null}

          {activeTab === "features" ? (
            resolved.featureNames.length === 0 ? (
              <p className="py-6 text-center text-sm text-fg-muted">No features selected for this property.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {resolved.featureNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-lg border border-border bg-surface-muted/40 px-3 py-1.5 text-xs font-medium text-fg"
                  >
                    {name}
                  </span>
                ))}
              </div>
            )
          ) : null}

          {activeTab === "documents" ? (
            documents.length === 0 ? (
              <p className="py-6 text-center text-sm text-fg-muted">No documents attached to this property.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface-muted/40 font-semibold text-fg-muted">
                      <th className="px-4 py-2.5">Document</th>
                      <th className="px-3 py-2.5">Folder</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Partner</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {documents.map((doc) => (
                      <tr key={doc.docId}>
                        <td className="px-4 py-2.5 font-medium text-fg">{doc.fileName || `Document #${doc.docId}`}</td>
                        <td className="px-3 py-2.5 text-fg-muted">{doc.folderPath || "Root"}</td>
                        <td className="px-3 py-2.5 text-fg-muted">{doc.fileType || "Record"}</td>
                        <td className="px-3 py-2.5 text-fg-muted">{doc.partnerName || "—"}</td>
                        <td className="px-4 py-2.5 text-right">
                          {doc.hasFile ? (
                            <a
                              href={getPropertyDocumentUrl(detail.propertyId, doc.docId, false)}
                              download={doc.fileName || undefined}
                              className="font-semibold text-brand-700 hover:underline"
                            >
                              Download
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : null}

          {activeTab === "history" ? (
            history.length === 0 ? (
              <p className="py-6 text-center text-sm text-fg-muted">No history entries recorded for this property.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface-muted/40 font-semibold text-fg-muted">
                      <th className="px-4 py-2.5">Date &amp; Time</th>
                      <th className="px-3 py-2.5">Activity</th>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-4 py-2.5">User</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {history.map((row) => (
                      <tr key={row.historyId}>
                        <td className="px-4 py-2.5 whitespace-nowrap text-fg">{formatDate(row.createDate, true)}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <Badge tone="neutral">{row.typeName}</Badge>
                        </td>
                        <td className="px-3 py-2.5 text-fg-muted">{row.historyText || "—"}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-fg-muted">{row.modifiedByName || "System"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : null}

          {activeTab === "ratings" ? (
            !ratings || ratings.items.length === 0 ? (
              <p className="py-6 text-center text-sm text-fg-muted">No evaluations recorded for this property.</p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {ratings.items.map((item) => (
                  <div key={item.evaluationId} className="space-y-1.5 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-fg">
                        {item.userName || `${item.userType} #${item.contactId || item.buyerId}`}
                      </span>
                      <span className="text-fg-subtle">{formatDate(item.dateCreated)}</span>
                    </div>
                    {item.comments ? <p className="text-fg-muted">{item.comments}</p> : null}
                  </div>
                ))}
              </div>
            )
          ) : null}
        </div>
      </div>

      {/* Photo Lightbox */}
      {lightboxUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxUrl(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Property image preview"
        >
          <div className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-xl border border-border bg-surface p-2 shadow-popover">
            <div className="mb-2 flex justify-end">
              <Button type="button" variant="secondary" size="sm" onClick={() => setLightboxUrl(null)}>
                Close
              </Button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightboxUrl} alt={resolved.title} className="max-h-[80vh] w-auto rounded-lg object-contain" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
