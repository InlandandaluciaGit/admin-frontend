import type {
  ExtractedScalar,
  MappedPropertyExtraction,
  PropertyFormState,
  PropertyLookups,
} from "@/types/propertyForm";

export interface AiFieldMeta {
  confidence: "high" | "medium" | "low";
  evidence: string | null;
  note: string | null;
  sourceValue: string;
}

export interface PendingOverwriteItem {
  key: string;
  label: string;
  currentDisplay: string;
  suggestedValue: string;
  suggestedDisplay: string;
  meta: AiFieldMeta;
}

export interface PendingManualSuggestion {
  key: "vendorId" | "listedByContactId" | "agentId" | "doorKey" | "partnerId" | "vendorLawyerId";
  label: string;
  rawName: string;
  matchedId: number | null;
  matchedLabel: string | null;
  evidence: string | null;
}

export type GeneralStringKey = Exclude<keyof PropertyFormState, "propertyId" | "propertyRef" | "descriptions" | "featureIds">;

export function createInitialPropertyState(defaultPartnerId?: number | null, defaultListedById?: number | null): PropertyFormState {
  return {
    vendorId: "",
    vendorName: "",
    propertyTypeId: "",
    propertyPartnerReference: "",
    statusId: "3", // New Property
    countryId: "2", // Spain
    regionId: "",
    areaId: "",
    postcodeId: "",
    catastroTaxValue: "",
    listedByContactId: defaultListedById ? String(defaultListedById) : "",
    agentId: "",
    cadastralRef: "",
    address: "",
    latitude: "",
    longitude: "",
    locationId: "0",
    viewsId: "0",
    bedrooms: "0",
    bathrooms: "0",
    yearConstructed: "",
    plotSqm: "",
    builtSqm: "",
    terraceSqm: "",
    enSuiteSqm: "",
    annualIbi: "",
    annualRubbish: "",
    communityFees: "",
    vendorPriceNet: "",
    originalPrice: "",
    publicPrice: "",
    youtubeVideoId: "",
    doorKey: "",
    partnerId: defaultPartnerId ? String(defaultPartnerId) : "",
    vendorLawyerId: "",
    descriptions: {},
    featureIds: [],
  };
}

/**
 * Determines whether a field currently holds an explicit user/existing value that must not be overwritten silently.
 * Default baseline values ("0" on bedrooms/bathrooms/location/views, "3" on status, "2" on country) are only considered
 * protected if the admin explicitly touched them (`dirtyFields.has(key)`).
 */
function hasManualValue(
  key: GeneralStringKey,
  state: PropertyFormState,
  dirtyFields: Set<string>,
): boolean {
  if (dirtyFields.has(key)) return true;
  const val = state[key].trim();
  if (!val) return false;
  if ((key === "statusId" && val === "3") || (key === "countryId" && val === "2")) return false;
  if ((key === "bedrooms" || key === "bathrooms" || key === "locationId" || key === "viewsId") && val === "0") {
    return false;
  }
  return true;
}

const GENERAL_FIELD_DEFS: Array<{
  formKey: GeneralStringKey;
  label: string;
  getVal: (g: MappedPropertyExtraction["general"]) => {
    scalar: ExtractedScalar<string | number | null>;
    display?: string | null;
  };
}> = [
  {
    formKey: "propertyTypeId",
    label: "Property Type",
    getVal: (g) => ({ scalar: g.propertyTypeId, display: g.propertyTypeId.matchedLabel }),
  },
  {
    formKey: "propertyPartnerReference",
    label: "Property Partner Reference",
    getVal: (g) => ({ scalar: g.propertyPartnerReference }),
  },
  {
    formKey: "statusId",
    label: "Property Status",
    getVal: (g) => ({ scalar: g.statusId, display: g.statusId.matchedLabel }),
  },
  {
    formKey: "countryId",
    label: "Country",
    getVal: (g) => ({ scalar: g.countryId, display: g.countryId.matchedLabel }),
  },
  {
    formKey: "regionId",
    label: "Area",
    getVal: (g) => ({ scalar: g.regionId, display: g.regionId.matchedLabel }),
  },
  {
    formKey: "areaId",
    label: "Town",
    getVal: (g) => ({ scalar: g.areaId, display: g.areaId.matchedLabel }),
  },
  {
    formKey: "postcodeId",
    label: "Postcode",
    getVal: (g) => ({ scalar: g.postcodeId, display: g.postcodeId.matchedCode }),
  },
  {
    formKey: "catastroTaxValue",
    label: "Catastro Tax Value / Minimum Declared Value",
    getVal: (g) => ({ scalar: g.catastroTaxValue }),
  },
  {
    formKey: "cadastralRef",
    label: "Cadastral Ref",
    getVal: (g) => ({ scalar: g.cadastralRef }),
  },
  {
    formKey: "address",
    label: "Address",
    getVal: (g) => ({ scalar: g.address }),
  },
  { formKey: "latitude", label: "Latitude", getVal: (g) => ({ scalar: g.latitude }) },
  { formKey: "longitude", label: "Longitude", getVal: (g) => ({ scalar: g.longitude }) },
  {
    formKey: "locationId",
    label: "Location",
    getVal: (g) => ({ scalar: g.locationId, display: g.locationId.matchedLabel }),
  },
  {
    formKey: "viewsId",
    label: "Views",
    getVal: (g) => ({ scalar: g.viewsId, display: g.viewsId.matchedLabel }),
  },
  { formKey: "bedrooms", label: "Bedrooms", getVal: (g) => ({ scalar: g.bedrooms }) },
  { formKey: "bathrooms", label: "Bathrooms", getVal: (g) => ({ scalar: g.bathrooms }) },
  { formKey: "yearConstructed", label: "Year Constructed", getVal: (g) => ({ scalar: g.yearConstructed }) },
  { formKey: "plotSqm", label: "Plot (m2)", getVal: (g) => ({ scalar: g.plotSqm }) },
  { formKey: "builtSqm", label: "Built (m2)", getVal: (g) => ({ scalar: g.builtSqm }) },
  { formKey: "terraceSqm", label: "Terrace (m2)", getVal: (g) => ({ scalar: g.terraceSqm }) },
  { formKey: "enSuiteSqm", label: "En Suite (m2)", getVal: (g) => ({ scalar: g.enSuiteSqm }) },
  { formKey: "annualIbi", label: "Annual IBI", getVal: (g) => ({ scalar: g.annualIbi }) },
  { formKey: "annualRubbish", label: "Annual Rubbish", getVal: (g) => ({ scalar: g.annualRubbish }) },
  { formKey: "communityFees", label: "Community Fees", getVal: (g) => ({ scalar: g.communityFees }) },
  { formKey: "vendorPriceNet", label: "Vendor Price (Net)", getVal: (g) => ({ scalar: g.vendorPriceNet }) },
  { formKey: "originalPrice", label: "Original Price", getVal: (g) => ({ scalar: g.originalPrice }) },
  { formKey: "publicPrice", label: "Public Price", getVal: (g) => ({ scalar: g.publicPrice }) },
  { formKey: "youtubeVideoId", label: "Youtube Video ID", getVal: (g) => ({ scalar: g.youtubeVideoId }) },
];

export function planExtractionApplication(params: {
  extraction: MappedPropertyExtraction;
  currentState: PropertyFormState;
  dirtyFields: Set<string>;
  lookups: PropertyLookups;
}): {
  nextState: PropertyFormState;
  appliedAiFields: Record<string, AiFieldMeta>;
  appliedDescLangs: Record<number, { short: boolean; main: boolean; evidence: string | null }>;
  appliedFeatureIds: Record<number, { evidence: string | null; confidence: "high" | "medium" | "low" }>;
  pendingOverwrites: PendingOverwriteItem[];
  manualSuggestions: PendingManualSuggestion[];
} {
  const { extraction, currentState, dirtyFields, lookups } = params;
  const nextState: PropertyFormState = {
    ...currentState,
    descriptions: { ...currentState.descriptions },
    featureIds: [...currentState.featureIds],
  };

  const appliedAiFields: Record<string, AiFieldMeta> = {};
  const pendingOverwrites: PendingOverwriteItem[] = [];

  for (const def of GENERAL_FIELD_DEFS) {
    const { scalar, display } = def.getVal(extraction.general);
    if (scalar.value === null || scalar.value === undefined || scalar.value === "") continue;

    const strVal = String(scalar.value);
    const meta: AiFieldMeta = {
      confidence: scalar.confidence,
      evidence: scalar.evidence,
      note: scalar.note,
      sourceValue: strVal,
    };

    const existing = currentState[def.formKey];
    if (hasManualValue(def.formKey, currentState, dirtyFields) && existing !== strVal) {
      pendingOverwrites.push({
        key: def.formKey,
        label: def.label,
        currentDisplay: existing || "(empty)",
        suggestedValue: strVal,
        suggestedDisplay: display || strVal,
        meta,
      });
      continue;
    }

    nextState[def.formKey] = strVal;
    appliedAiFields[def.formKey] = meta;
  }

  // Descriptions
  const appliedDescLangs: Record<number, { short: boolean; main: boolean; evidence: string | null }> = {};
  for (const desc of extraction.descriptions) {
    const existing = nextState.descriptions[desc.languageId] ?? {
      shortDescription: "",
      mainDescription: "",
      enTranslation: desc.languageCode === "EN",
    };
    const langName = lookups.languages.find((l) => l.id === desc.languageId)?.name ?? desc.languageCode;
    const updated = { ...existing };
    const track = { short: false, main: false, evidence: desc.evidence };

    if (desc.shortDescription) {
      const shortKey = `desc:${desc.languageId}:short`;
      if ((dirtyFields.has(shortKey) || existing.shortDescription.trim()) && existing.shortDescription.trim() !== desc.shortDescription.trim()) {
        pendingOverwrites.push({
          key: shortKey,
          label: `${langName} Short Description`,
          currentDisplay: existing.shortDescription.slice(0, 80),
          suggestedValue: desc.shortDescription,
          suggestedDisplay: desc.shortDescription,
          meta: { confidence: "high", evidence: desc.evidence, note: null, sourceValue: desc.shortDescription },
        });
      } else {
        updated.shortDescription = desc.shortDescription;
        track.short = true;
      }
    }

    if (desc.mainDescription) {
      const mainKey = `desc:${desc.languageId}:main`;
      if ((dirtyFields.has(mainKey) || existing.mainDescription.trim()) && existing.mainDescription.trim() !== desc.mainDescription.trim()) {
        pendingOverwrites.push({
          key: mainKey,
          label: `${langName} Main Description`,
          currentDisplay: `${existing.mainDescription.slice(0, 80)}...`,
          suggestedValue: desc.mainDescription,
          suggestedDisplay: `${desc.mainDescription.slice(0, 120)}${desc.mainDescription.length > 120 ? "..." : ""}`,
          meta: { confidence: "high", evidence: desc.evidence, note: null, sourceValue: desc.mainDescription },
        });
      } else {
        updated.mainDescription = desc.mainDescription;
        track.main = true;
      }
    }

    nextState.descriptions[desc.languageId] = updated;
    if (track.short || track.main) {
      appliedDescLangs[desc.languageId] = track;
    }
  }

  // Features (add extracted features without removing manually selected ones)
  const featureSet = new Set(nextState.featureIds);
  const appliedFeatureIds: Record<number, { evidence: string | null; confidence: "high" | "medium" | "low" }> = {};
  for (const feat of extraction.features) {
    featureSet.add(feat.featuresId);
    appliedFeatureIds[feat.featuresId] = {
      evidence: feat.evidence,
      confidence: feat.confidence,
    };
  }
  nextState.featureIds = Array.from(featureSet);

  // Explicit manual-only suggestions (require manual confirmation click)
  const mf = extraction.manualFieldsIfExplicit;
  const manualSuggestions: PendingManualSuggestion[] = [];
  if (mf.vendorId.rawName) {
    manualSuggestions.push({
      key: "vendorId",
      label: "Vendor",
      rawName: mf.vendorId.rawName,
      matchedId: mf.vendorId.value,
      matchedLabel: mf.vendorId.matchedLabel,
      evidence: mf.vendorId.evidence,
    });
  }
  if (mf.listedByContactId.rawName) {
    manualSuggestions.push({
      key: "listedByContactId",
      label: "Property Listed By",
      rawName: mf.listedByContactId.rawName,
      matchedId: mf.listedByContactId.value,
      matchedLabel: mf.listedByContactId.matchedLabel,
      evidence: mf.listedByContactId.evidence,
    });
  }
  if (mf.agentId.rawName) {
    manualSuggestions.push({
      key: "agentId",
      label: "Agent",
      rawName: mf.agentId.rawName,
      matchedId: mf.agentId.value,
      matchedLabel: mf.agentId.matchedLabel,
      evidence: mf.agentId.evidence,
    });
  }
  if (mf.doorKey.value) {
    manualSuggestions.push({
      key: "doorKey",
      label: "Door Key",
      rawName: mf.doorKey.value,
      matchedId: null,
      matchedLabel: mf.doorKey.value,
      evidence: mf.doorKey.evidence,
    });
  }
  if (mf.partnerId.rawName) {
    manualSuggestions.push({
      key: "partnerId",
      label: "Partner",
      rawName: mf.partnerId.rawName,
      matchedId: mf.partnerId.value,
      matchedLabel: mf.partnerId.matchedLabel,
      evidence: mf.partnerId.evidence,
    });
  }
  if (mf.vendorLawyerId.rawName) {
    manualSuggestions.push({
      key: "vendorLawyerId",
      label: "Vendor's Lawyer",
      rawName: mf.vendorLawyerId.rawName,
      matchedId: mf.vendorLawyerId.value,
      matchedLabel: mf.vendorLawyerId.matchedLabel,
      evidence: mf.vendorLawyerId.evidence,
    });
  }

  return {
    nextState,
    appliedAiFields,
    appliedDescLangs,
    appliedFeatureIds,
    pendingOverwrites,
    manualSuggestions,
  };
}

export function validatePropertyState(state: PropertyFormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!state.propertyTypeId) errors.propertyTypeId = "Property Type is required.";
  if (!state.statusId) errors.statusId = "Property Status is required.";
  if (!state.countryId) errors.countryId = "Country is required.";
  if (!state.postcodeId) errors.postcodeId = "Postcode is required.";
  if (state.catastroTaxValue.length > 250) errors.catastroTaxValue = "Maximum 250 characters.";
  if (state.cadastralRef.length > 50) errors.cadastralRef = "Maximum 50 characters.";
  if (state.address.length > 250) errors.address = "Maximum 250 characters.";
  if (state.propertyPartnerReference.length > 20) errors.propertyPartnerReference = "Maximum 20 characters.";
  if (state.doorKey.length > 10) errors.doorKey = "Maximum 10 characters.";

  const checkFee = (key: "annualIbi" | "annualRubbish" | "communityFees", label: string) => {
    const raw = state[key].trim();
    if (!raw) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > 9999.99) {
      errors[key] = `${label} must be between 0 and 9999.99 EUR.`;
    }
  };
  checkFee("annualIbi", "Annual IBI");
  checkFee("annualRubbish", "Annual Rubbish");
  checkFee("communityFees", "Community Fees");

  const checkInt = (
    key: "plotSqm" | "builtSqm" | "terraceSqm" | "enSuiteSqm" | "vendorPriceNet" | "originalPrice" | "publicPrice",
    label: string,
  ) => {
    const raw = state[key].trim();
    if (!raw) return;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0) {
      errors[key] = `${label} must be a whole non-negative number.`;
    }
  };
  checkInt("plotSqm", "Plot (m2)");
  checkInt("builtSqm", "Built (m2)");
  checkInt("terraceSqm", "Terrace (m2)");
  checkInt("enSuiteSqm", "En Suite (m2)");
  checkInt("vendorPriceNet", "Vendor Price (Net)");
  checkInt("originalPrice", "Original Price");
  checkInt("publicPrice", "Public Price");

  if (state.latitude.trim()) {
    const lat = Number(state.latitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) errors.latitude = "Latitude must be between -90 and 90.";
  }
  if (state.longitude.trim()) {
    const lng = Number(state.longitude);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) errors.longitude = "Longitude must be between -180 and 180.";
  }

  return errors;
}

export function buildSavePayload(state: PropertyFormState): Record<string, unknown> {
  const numOrNull = (val: string): number | null => (val.trim() === "" ? null : Number(val));
  const intOrZero = (val: string): number => (val.trim() === "" ? 0 : Number.parseInt(val, 10));

  const descriptions = Object.entries(state.descriptions)
    .map(([langId, d]) => ({
      languageId: Number(langId),
      shortDescription: d.shortDescription.trim() || null,
      mainDescription: d.mainDescription.trim() || null,
      enTranslation: d.enTranslation,
    }))
    .filter((d) => d.shortDescription || d.mainDescription);

  return {
    vendorId: intOrZero(state.vendorId),
    propertyTypeId: Number(state.propertyTypeId),
    propertyPartnerReference: state.propertyPartnerReference.trim() || null,
    statusId: Number(state.statusId),
    countryId: Number(state.countryId),
    postcodeId: Number(state.postcodeId),
    catastroTaxValue: state.catastroTaxValue.trim() || null,
    listedByContactId: intOrZero(state.listedByContactId),
    agentId: intOrZero(state.agentId),
    cadastralRef: state.cadastralRef.trim() || null,
    address: state.address.trim() || null,
    latitude: numOrNull(state.latitude),
    longitude: numOrNull(state.longitude),
    locationId: intOrZero(state.locationId),
    viewsId: intOrZero(state.viewsId),
    bedrooms: intOrZero(state.bedrooms),
    bathrooms: intOrZero(state.bathrooms),
    yearConstructed: numOrNull(state.yearConstructed),
    plotSqm: numOrNull(state.plotSqm),
    builtSqm: numOrNull(state.builtSqm),
    terraceSqm: numOrNull(state.terraceSqm),
    enSuiteSqm: numOrNull(state.enSuiteSqm),
    annualIbi: numOrNull(state.annualIbi),
    annualRubbish: numOrNull(state.annualRubbish),
    communityFees: numOrNull(state.communityFees),
    vendorPriceNet: numOrNull(state.vendorPriceNet),
    originalPrice: numOrNull(state.originalPrice),
    publicPrice: numOrNull(state.publicPrice),
    youtubeVideoId: state.youtubeVideoId.trim() || null,
    doorKey: state.doorKey.trim() || null,
    partnerId: intOrZero(state.partnerId),
    vendorLawyerId: intOrZero(state.vendorLawyerId),
    descriptions,
    featureIds: state.featureIds,
  };
}
