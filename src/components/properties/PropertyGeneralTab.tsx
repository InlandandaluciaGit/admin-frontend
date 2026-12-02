"use client";

import { useMemo, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { NamedLookup, PropertyFormState, PropertyLookups } from "@/types/propertyForm";
import type { GeneralStringKey } from "./applyExtraction";

interface PropertyGeneralTabProps {
  state: PropertyFormState;
  lookups: PropertyLookups;
  vendorOptions: NamedLookup[];
  adminDisplayName: string;
  errors: Record<string, string>;
  onChangeField: (key: GeneralStringKey, value: string) => void;
  onChangeRegion: (regionId: string) => void;
  onChangeTown: (areaId: string) => void;
  onChangePostcode: (postcodeId: string) => void;
}

const CONTROL_BASE =
  "h-10 w-full rounded-lg border bg-surface px-3 text-sm text-fg placeholder:text-fg-subtle transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15";

const TEXTAREA_BASE =
  "w-full rounded-lg border bg-surface px-3 py-2.5 text-sm text-fg placeholder:text-fg-subtle transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15";

function SectionHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div>
      <h3 className="text-[15px] font-bold tracking-tight text-fg">{title}</h3>
      {subtitle ? <p className="text-xs text-fg-muted">{subtitle}</p> : null}
    </div>
  );
}

function FieldBlock({
  label,
  required = false,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  htmlFor?: string;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-semibold text-fg">
        {label}
        {required ? <span className="ml-0.5 text-danger-600">*</span> : null}
      </label>

      <div className={cn("rounded-lg transition-colors", error ? "ring-1 ring-danger-500" : "")}>
        {children}
      </div>

      {hint ? <span className="text-[11px] text-fg-subtle">{hint}</span> : null}
      {error ? <span className="text-xs font-medium text-danger-600">{error}</span> : null}
    </div>
  );
}

function StepperInput({
  id,
  value,
  onChange,
  hasError,
  ariaLabel,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  hasError?: boolean;
  ariaLabel: string;
}) {
  const numeric = Math.max(0, Number.parseInt(value || "0", 10) || 0);

  return (
    <div
      className={cn(
        "flex h-10 w-full items-center justify-between overflow-hidden rounded-lg border bg-surface",
        hasError ? "border-danger-500" : "border-border-strong",
      )}
    >
      <button
        type="button"
        onClick={() => onChange(String(Math.max(0, numeric - 1)))}
        aria-label={`Decrease ${ariaLabel}`}
        className="flex h-full w-10 items-center justify-center text-base font-semibold text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg disabled:opacity-40"
        disabled={numeric <= 0}
      >
        −
      </button>
      <input
        id={id}
        type="number"
        min={0}
        max={99}
        value={numeric}
        onChange={(e) => {
          const parsed = Number.parseInt(e.target.value, 10);
          onChange(Number.isFinite(parsed) && parsed >= 0 ? String(Math.min(99, parsed)) : "0");
        }}
        aria-label={ariaLabel}
        className="h-full w-full min-w-0 bg-transparent text-center text-sm font-semibold text-fg tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={() => onChange(String(Math.min(99, numeric + 1)))}
        aria-label={`Increase ${ariaLabel}`}
        className="flex h-full w-10 items-center justify-center text-base font-semibold text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg"
      >
        +
      </button>
    </div>
  );
}

export function PropertyGeneralTab({
  state,
  lookups,
  vendorOptions,
  adminDisplayName,
  errors,
  onChangeField,
  onChangeRegion,
  onChangeTown,
  onChangePostcode,
}: PropertyGeneralTabProps) {
  const currentYear = new Date().getFullYear() + 1;

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = currentYear; y >= 1700; y -= 1) years.push(y);
    return years;
  }, [currentYear]);

  const filteredRegions = useMemo(() => {
    const cId = Number(state.countryId);
    if (!cId) return lookups.regions;
    return lookups.regions.filter((r) => r.countryIds.includes(cId));
  }, [lookups.regions, state.countryId]);

  const filteredTowns = useMemo(() => {
    const rId = Number(state.regionId);
    if (!rId) return lookups.towns;
    return lookups.towns.filter((t) => t.regionIds.includes(rId));
  }, [lookups.towns, state.regionId]);

  const filteredPostcodes = useMemo(() => {
    const rId = Number(state.regionId);
    const aId = Number(state.areaId);
    return lookups.postcodes.filter((p) => {
      if (aId && p.areaId !== aId) return false;
      if (rId && p.regionId !== rId) return false;
      return true;
    });
  }, [lookups.postcodes, state.regionId, state.areaId]);

  const borderClass = (key: GeneralStringKey) => (errors[key] ? "border-danger-500" : "border-border-strong");

  return (
    <div className="divide-y divide-border">
      {/* 1. Basic Information */}
      <section className="py-6 first:pt-2">
        <SectionHeader title="Basic Information" />
        <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
          <FieldBlock
            label="Property Type"
            required
            htmlFor="prop-type"
            error={errors.propertyTypeId}
          >
            <select
              id="prop-type"
              value={state.propertyTypeId}
              onChange={(e) => onChangeField("propertyTypeId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("propertyTypeId"))}
            >
              <option value="">Select Property Type</option>
              {lookups.propertyTypes.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Property Status"
            required
            htmlFor="prop-status"
            error={errors.statusId}
          >
            <select
              id="prop-status"
              value={state.statusId}
              onChange={(e) => onChangeField("statusId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("statusId"))}
            >
              <option value="">Select Status</option>
              {lookups.propertyStatuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Property Partner Reference"
            htmlFor="prop-partner-ref"
            error={errors.propertyPartnerReference}
          >
            <input
              id="prop-partner-ref"
              type="text"
              maxLength={20}
              placeholder="Enter partner reference"
              value={state.propertyPartnerReference}
              onChange={(e) => onChangeField("propertyPartnerReference", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("propertyPartnerReference"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Vendor"
            htmlFor="prop-vendor"
            error={errors.vendorId}
          >
            <select
              id="prop-vendor"
              value={state.vendorId}
              onChange={(e) => onChangeField("vendorId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("vendorId"))}
            >
              <option value="">Select Vendor</option>
              {state.vendorId &&
              state.vendorName &&
              !vendorOptions.some((v) => String(v.id) === state.vendorId) ? (
                <option value={state.vendorId}>{state.vendorName}</option>
              ) : null}
              {vendorOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Property Listed By"
            htmlFor="prop-listed-by"
            error={errors.listedByContactId}
            hint={`Active session: ${adminDisplayName} — Inland Andalucia Ltd`}
          >
            <select
              id="prop-listed-by"
              value={state.listedByContactId}
              onChange={(e) => onChangeField("listedByContactId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("listedByContactId"))}
            >
              <option value="">Select Lister</option>
              {lookups.listedBy.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Agent"
            htmlFor="prop-agent"
            error={errors.agentId}
          >
            <select
              id="prop-agent"
              value={state.agentId}
              onChange={(e) => onChangeField("agentId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("agentId"))}
            >
              <option value="">Select Agent</option>
              {lookups.agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </FieldBlock>
        </div>
      </section>

      {/* 2. Location */}
      <section className="py-6">
        <SectionHeader title="Location" />
        <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <FieldBlock
            label="Country"
            required
            htmlFor="prop-country"
            error={errors.countryId}
          >
            <select
              id="prop-country"
              value={state.countryId}
              onChange={(e) => onChangeField("countryId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("countryId"))}
            >
              {lookups.countries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Area"
            required
            htmlFor="prop-area"
            error={errors.regionId}
          >
            <select
              id="prop-area"
              value={state.regionId}
              onChange={(e) => onChangeRegion(e.target.value)}
              className={cn(CONTROL_BASE, borderClass("regionId"))}
            >
              <option value="">Select Area</option>
              {filteredRegions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Town"
            required
            htmlFor="prop-town"
            error={errors.areaId}
          >
            <select
              id="prop-town"
              value={state.areaId}
              onChange={(e) => onChangeTown(e.target.value)}
              className={cn(CONTROL_BASE, borderClass("areaId"))}
            >
              <option value="">Select Town</option>
              {filteredTowns.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Postcode"
            required
            htmlFor="prop-postcode"
            error={errors.postcodeId}
          >
            <select
              id="prop-postcode"
              value={state.postcodeId}
              onChange={(e) => onChangePostcode(e.target.value)}
              className={cn(CONTROL_BASE, borderClass("postcodeId"))}
            >
              <option value="">Select Postcode</option>
              {filteredPostcodes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Address"
            htmlFor="prop-address"
            error={errors.address}
            hint={`${state.address.length}/250 characters`}
            className="sm:col-span-2 lg:col-span-4"
          >
            <input
              id="prop-address"
              type="text"
              maxLength={250}
              placeholder="Enter full street or rural address"
              value={state.address}
              onChange={(e) => onChangeField("address", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("address"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Location Setting"
            htmlFor="prop-location"
            error={errors.locationId}
          >
            <select
              id="prop-location"
              value={state.locationId}
              onChange={(e) => onChangeField("locationId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("locationId"))}
            >
              {lookups.locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Cadastral Ref"
            htmlFor="prop-cadastral"
            error={errors.cadastralRef}
          >
            <input
              id="prop-cadastral"
              type="text"
              maxLength={50}
              placeholder="Enter cadastral reference"
              value={state.cadastralRef}
              onChange={(e) => onChangeField("cadastralRef", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("cadastralRef"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Latitude"
            htmlFor="prop-lat"
            error={errors.latitude}
            hint="e.g. 37.2415"
          >
            <input
              id="prop-lat"
              type="number"
              step="any"
              placeholder="e.g. 37.0"
              value={state.latitude}
              onChange={(e) => onChangeField("latitude", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("latitude"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Longitude"
            htmlFor="prop-lng"
            error={errors.longitude}
            hint="e.g. -4.1982"
          >
            <input
              id="prop-lng"
              type="number"
              step="any"
              placeholder="e.g. -4.0"
              value={state.longitude}
              onChange={(e) => onChangeField("longitude", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("longitude"))}
            />
          </FieldBlock>
        </div>
      </section>

      {/* 3. Property Details */}
      <section className="py-6">
        <SectionHeader title="Property Details" />
        <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          <FieldBlock
            label="Bedrooms"
            htmlFor="prop-bedrooms"
            error={errors.bedrooms}
          >
            <StepperInput
              id="prop-bedrooms"
              value={state.bedrooms}
              onChange={(v) => onChangeField("bedrooms", v)}
              hasError={Boolean(errors.bedrooms)}
              ariaLabel="Bedrooms"
            />
          </FieldBlock>

          <FieldBlock
            label="Bathrooms"
            htmlFor="prop-bathrooms"
            error={errors.bathrooms}
          >
            <StepperInput
              id="prop-bathrooms"
              value={state.bathrooms}
              onChange={(v) => onChangeField("bathrooms", v)}
              hasError={Boolean(errors.bathrooms)}
              ariaLabel="Bathrooms"
            />
          </FieldBlock>

          <FieldBlock
            label="Build Size (m²)"
            htmlFor="prop-built"
            error={errors.builtSqm}
          >
            <input
              id="prop-built"
              type="number"
              step={1}
              min={0}
              placeholder="Enter built size"
              value={state.builtSqm}
              onChange={(e) => onChangeField("builtSqm", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("builtSqm"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Plot Size (m²)"
            htmlFor="prop-plot"
            error={errors.plotSqm}
          >
            <input
              id="prop-plot"
              type="number"
              step={1}
              min={0}
              placeholder="Enter plot size"
              value={state.plotSqm}
              onChange={(e) => onChangeField("plotSqm", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("plotSqm"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Year Built"
            htmlFor="prop-year"
            error={errors.yearConstructed}
          >
            <select
              id="prop-year"
              value={state.yearConstructed}
              onChange={(e) => onChangeField("yearConstructed", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("yearConstructed"))}
            >
              <option value="">Select year</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Terrace (m²)"
            htmlFor="prop-terrace"
            error={errors.terraceSqm}
          >
            <input
              id="prop-terrace"
              type="number"
              step={1}
              min={0}
              placeholder="Enter terrace size"
              value={state.terraceSqm}
              onChange={(e) => onChangeField("terraceSqm", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("terraceSqm"))}
            />
          </FieldBlock>

          <FieldBlock
            label="En Suite (m²)"
            htmlFor="prop-ensuite"
            error={errors.enSuiteSqm}
          >
            <input
              id="prop-ensuite"
              type="number"
              step={1}
              min={0}
              placeholder="Enter en suite size"
              value={state.enSuiteSqm}
              onChange={(e) => onChangeField("enSuiteSqm", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("enSuiteSqm"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Views"
            htmlFor="prop-views"
            error={errors.viewsId}
            className="sm:col-span-2 lg:col-span-2 xl:col-span-3"
          >
            <select
              id="prop-views"
              value={state.viewsId}
              onChange={(e) => onChangeField("viewsId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("viewsId"))}
            >
              {lookups.views.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </FieldBlock>
        </div>
      </section>

      {/* 4. Pricing & Financials */}
      <section className="py-6">
        <SectionHeader title="Pricing & Financials" />
        <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <FieldBlock
            label="Public Price (€)"
            htmlFor="prop-public-price"
            error={errors.publicPrice}
          >
            <input
              id="prop-public-price"
              type="number"
              step={1}
              min={0}
              placeholder="e.g. 165000"
              value={state.publicPrice}
              onChange={(e) => onChangeField("publicPrice", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("publicPrice"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Original Price (€)"
            htmlFor="prop-original-price"
            error={errors.originalPrice}
          >
            <input
              id="prop-original-price"
              type="number"
              step={1}
              min={0}
              placeholder="e.g. 180000"
              value={state.originalPrice}
              onChange={(e) => onChangeField("originalPrice", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("originalPrice"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Vendor Price Net (€)"
            htmlFor="prop-vendor-price"
            error={errors.vendorPriceNet}
          >
            <input
              id="prop-vendor-price"
              type="number"
              step={1}
              min={0}
              placeholder="e.g. 155000"
              value={state.vendorPriceNet}
              onChange={(e) => onChangeField("vendorPriceNet", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("vendorPriceNet"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Annual IBI (€)"
            htmlFor="prop-ibi"
            error={errors.annualIbi}
            hint="Annual council tax (0 – 9999.99)"
          >
            <input
              id="prop-ibi"
              type="number"
              step="0.01"
              min={0}
              max={9999.99}
              placeholder="e.g. 240.00"
              value={state.annualIbi}
              onChange={(e) => onChangeField("annualIbi", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("annualIbi"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Annual Rubbish (€)"
            htmlFor="prop-rubbish"
            error={errors.annualRubbish}
            hint="Annual waste fee (0 – 9999.99)"
          >
            <input
              id="prop-rubbish"
              type="number"
              step="0.01"
              min={0}
              max={9999.99}
              placeholder="e.g. 60.00"
              value={state.annualRubbish}
              onChange={(e) => onChangeField("annualRubbish", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("annualRubbish"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Community Fees (€)"
            htmlFor="prop-community"
            error={errors.communityFees}
            hint="Annual or periodic fee (0 – 9999.99)"
          >
            <input
              id="prop-community"
              type="number"
              step="0.01"
              min={0}
              max={9999.99}
              placeholder="e.g. 300.00"
              value={state.communityFees}
              onChange={(e) => onChangeField("communityFees", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("communityFees"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Catastro Tax Value / Minimum Declared Value"
            htmlFor="prop-catastro"
            error={errors.catastroTaxValue}
            hint={`${state.catastroTaxValue.length}/250 characters`}
            className="md:col-span-2 lg:col-span-3"
          >
            <textarea
              id="prop-catastro"
              rows={2}
              maxLength={250}
              placeholder="Optional catastro tax value notes or minimum declared value..."
              value={state.catastroTaxValue}
              onChange={(e) => onChangeField("catastroTaxValue", e.target.value)}
              className={cn(TEXTAREA_BASE, borderClass("catastroTaxValue"))}
            />
          </FieldBlock>
        </div>
      </section>

      {/* 5. Media & Administration */}
      <section className="py-6 last:pb-2">
        <SectionHeader title="Media & Partners" />
        <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <FieldBlock
            label="YouTube Video ID"
            htmlFor="prop-youtube"
            error={errors.youtubeVideoId}
          >
            <input
              id="prop-youtube"
              type="text"
              maxLength={100}
              placeholder="Enter YouTube video ID"
              value={state.youtubeVideoId}
              onChange={(e) => onChangeField("youtubeVideoId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("youtubeVideoId"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Door Key"
            htmlFor="prop-doorkey"
            error={errors.doorKey}
          >
            <input
              id="prop-doorkey"
              type="text"
              maxLength={10}
              placeholder="Key hook / code"
              value={state.doorKey}
              onChange={(e) => onChangeField("doorKey", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("doorKey"))}
            />
          </FieldBlock>

          <FieldBlock
            label="Partner"
            htmlFor="prop-partner"
            error={errors.partnerId}
          >
            <select
              id="prop-partner"
              value={state.partnerId}
              onChange={(e) => onChangeField("partnerId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("partnerId"))}
            >
              <option value="">Select Partner</option>
              {lookups.partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </FieldBlock>

          <FieldBlock
            label="Vendor's Lawyer"
            htmlFor="prop-lawyer"
            error={errors.vendorLawyerId}
          >
            <select
              id="prop-lawyer"
              value={state.vendorLawyerId}
              onChange={(e) => onChangeField("vendorLawyerId", e.target.value)}
              className={cn(CONTROL_BASE, borderClass("vendorLawyerId"))}
            >
              <option value="">None</option>
              {lookups.lawyers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </FieldBlock>
        </div>
      </section>
    </div>
  );
}
