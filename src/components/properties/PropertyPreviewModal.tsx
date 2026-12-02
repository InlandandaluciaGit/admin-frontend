"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { fetchPropertyById } from "@/services/propertyForm.service";
import type { AdminPropertyDetail, AdminPropertyListItem, PropertyLookups } from "@/types/propertyForm";
import { PropertyStatusBadge } from "./PropertyStatusBadge";

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.inlandandalucia.com").replace(/\/$/, "");
const euro = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

interface PropertyPreviewModalProps {
  property: AdminPropertyListItem | null;
  lookups: PropertyLookups | null;
  onClose: () => void;
}

function PropertyPreviewDialog({
  property,
  lookups,
  onClose,
}: {
  property: AdminPropertyListItem;
  lookups: PropertyLookups | null;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<AdminPropertyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEscapeKey(onClose, true);
  useBodyScrollLock(true);

  useEffect(() => {
    let active = true;
    fetchPropertyById(property.propertyId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load full property details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [property.propertyId]);

  const featureNames =
    detail?.featureIds && lookups
      ? detail.featureIds
          .map((id) => lookups.features.find((f) => f.id === id)?.name)
          .filter((x): x is string => Boolean(x))
      : [];

  const enDesc = detail?.descriptions?.find((d) => Number(d.languageId) === 1);
  const esDesc = detail?.descriptions?.find((d) => Number(d.languageId) === 2);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Property ${property.propertyRef}`}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-popover">
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">Ref: {property.propertyRef}</Badge>
              <Badge tone="neutral">{property.propertyType}</Badge>
              <PropertyStatusBadge status={property.status} statusId={property.statusId} />
            </div>
            <h2 className="mt-1.5 text-base font-semibold text-fg">{property.title}</h2>
            <p className="text-xs text-fg-muted">
              {[property.town, property.area, property.postcode].filter(Boolean).join(" · ") || "Location not specified"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg p-1.5 text-fg-muted hover:bg-surface-muted hover:text-fg"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface-muted/40 p-3.5 sm:grid-cols-4">
            <div>
              <p className="text-[11px] font-medium text-fg-subtle uppercase">Public Price</p>
              <p className="mt-0.5 text-sm font-bold text-brand-700">
                {property.publicPrice !== null && property.publicPrice > 0 ? euro.format(property.publicPrice) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-fg-subtle uppercase">Beds / Baths</p>
              <p className="mt-0.5 text-sm font-semibold text-fg">
                {property.bedrooms} / {property.bathrooms}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-fg-subtle uppercase">Built / Plot</p>
              <p className="mt-0.5 text-sm font-semibold text-fg">
                {detail ? `${detail.builtSqm || 0} / ${detail.plotSqm || 0} m²` : loading ? "..." : "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-fg-subtle uppercase">Year Built</p>
              <p className="mt-0.5 text-sm font-semibold text-fg">
                {detail ? detail.yearConstructed || "—" : loading ? "..." : "—"}
              </p>
            </div>
          </div>

          {detail?.address ? (
            <div>
              <p className="text-xs font-semibold text-fg">Address</p>
              <p className="mt-0.5 text-xs text-fg-muted">{detail.address}</p>
            </div>
          ) : null}

          {detail?.cadastralRef || detail?.catastroTaxValue ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {detail.cadastralRef ? (
                <div>
                  <p className="text-xs font-semibold text-fg">Cadastral Ref</p>
                  <p className="mt-0.5 text-xs text-fg-muted">{detail.cadastralRef}</p>
                </div>
              ) : null}
              {detail.catastroTaxValue ? (
                <div>
                  <p className="text-xs font-semibold text-fg">Catastro / Reference Value</p>
                  <p className="mt-0.5 whitespace-pre-line text-xs text-fg-muted">{detail.catastroTaxValue}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {enDesc?.mainDescription || esDesc?.mainDescription ? (
            <div className="space-y-2">
              {enDesc?.mainDescription ? (
                <div>
                  <p className="text-xs font-semibold text-fg">Description (EN)</p>
                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-fg-muted">
                    {enDesc.mainDescription}
                  </p>
                </div>
              ) : null}
              {esDesc?.mainDescription ? (
                <div>
                  <p className="text-xs font-semibold text-fg">Descripción (ES)</p>
                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-fg-muted">
                    {esDesc.mainDescription}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          {featureNames.length > 0 ? (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-fg">Features ({featureNames.length})</p>
              <div className="flex flex-wrap gap-1.5">
                {featureNames.map((name) => (
                  <span key={name} className="rounded-md border border-border bg-surface-muted/50 px-2 py-0.5 text-xs text-fg-muted">
                    {name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-muted/40 px-5 py-3">
          {property.display && property.propertyRef ? (
            <a
              href={`${PUBLIC_SITE_URL}/properties/${encodeURIComponent(property.propertyRef)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-fg hover:bg-surface-muted"
            >
              View on Website
            </a>
          ) : (
            <span className="text-xs text-fg-subtle">Not currently public on website (Display = false)</span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-fg hover:bg-surface-muted"
            >
              Close
            </button>
            <Link
              href={`/properties/add?id=${property.propertyId}`}
              className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-3.5 text-xs font-semibold text-white hover:bg-brand-700"
            >
              Edit Property
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PropertyPreviewModal({ property, lookups, onClose }: PropertyPreviewModalProps) {
  if (!property) return null;
  return <PropertyPreviewDialog key={property.propertyId} property={property} lookups={lookups} onClose={onClose} />;
}
