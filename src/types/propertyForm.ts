export interface NamedLookup {
  id: number;
  name: string;
}

export interface CountryLookup extends NamedLookup {
  code: string;
}

export interface PropertyTypeLookup extends NamedLookup {
  code: string;
}

export interface TownLookup extends NamedLookup {
  regionIds: number[];
}

export interface PostcodeLookup {
  id: number;
  code: string;
  countryId: number;
  regionId: number;
  areaId: number;
  latitude: number | null;
  longitude: number | null;
}

export interface LanguageLookup extends NamedLookup {
  code: string;
}

export interface ContactLookup extends NamedLookup {
  partnerId: number | null;
}

export interface PropertyLookups {
  countries: CountryLookup[];
  regions: Array<NamedLookup & { countryIds: number[] }>;
  towns: TownLookup[];
  postcodes: PostcodeLookup[];
  propertyTypes: PropertyTypeLookup[];
  propertyStatuses: NamedLookup[];
  locations: NamedLookup[];
  views: NamedLookup[];
  features: NamedLookup[];
  languages: LanguageLookup[];
  listedBy: ContactLookup[];
  agents: ContactLookup[];
  partners: NamedLookup[];
  lawyers: ContactLookup[];
}

export interface ExtractedScalar<T = string | number | null> {
  value: T;
  confidence: "high" | "medium" | "low";
  evidence: string | null;
  note: string | null;
}

export interface ExtractedConflict {
  field: string;
  candidates: string[];
  reason: string;
}

export interface ExtractedDescriptionEntry {
  languageCode: string;
  languageId: number;
  shortDescription: string | null;
  mainDescription: string | null;
  evidence: string | null;
}

export interface ExtractedFeatureEntry {
  featuresId: number;
  name: string;
  evidence: string | null;
  confidence: "high" | "medium" | "low";
}

export interface MappedPropertyExtraction {
  documentLanguage: string | null;
  general: {
    propertyTypeId: ExtractedScalar<number | null> & { matchedLabel: string | null };
    propertyPartnerReference: ExtractedScalar<string | null>;
    statusId: ExtractedScalar<number | null> & { matchedLabel: string | null };
    countryId: ExtractedScalar<number | null> & { matchedLabel: string | null };
    regionId: ExtractedScalar<number | null> & { matchedLabel: string | null };
    areaId: ExtractedScalar<number | null> & { matchedLabel: string | null };
    postcodeId: ExtractedScalar<number | null> & { matchedCode: string | null };
    catastroTaxValue: ExtractedScalar<string | null>;
    cadastralRef: ExtractedScalar<string | null>;
    address: ExtractedScalar<string | null>;
    latitude: ExtractedScalar<number | null>;
    longitude: ExtractedScalar<number | null>;
    locationId: ExtractedScalar<number | null> & { matchedLabel: string | null };
    viewsId: ExtractedScalar<number | null> & { matchedLabel: string | null };
    bedrooms: ExtractedScalar<number | null>;
    bathrooms: ExtractedScalar<number | null>;
    yearConstructed: ExtractedScalar<number | null>;
    plotSqm: ExtractedScalar<number | null>;
    builtSqm: ExtractedScalar<number | null>;
    terraceSqm: ExtractedScalar<number | null>;
    enSuiteSqm: ExtractedScalar<number | null>;
    annualIbi: ExtractedScalar<number | null>;
    annualRubbish: ExtractedScalar<number | null>;
    communityFees: ExtractedScalar<number | null>;
    vendorPriceNet: ExtractedScalar<number | null>;
    originalPrice: ExtractedScalar<number | null>;
    publicPrice: ExtractedScalar<number | null>;
    youtubeVideoId: ExtractedScalar<string | null>;
  };
  manualFieldsIfExplicit: {
    vendorId: ExtractedScalar<number | null> & { rawName: string | null; matchedLabel: string | null };
    listedByContactId: ExtractedScalar<number | null> & { rawName: string | null; matchedLabel: string | null };
    agentId: ExtractedScalar<number | null> & { rawName: string | null; matchedLabel: string | null };
    doorKey: ExtractedScalar<string | null>;
    partnerId: ExtractedScalar<number | null> & { rawName: string | null; matchedLabel: string | null };
    vendorLawyerId: ExtractedScalar<number | null> & { rawName: string | null; matchedLabel: string | null };
  };
  descriptions: ExtractedDescriptionEntry[];
  features: ExtractedFeatureEntry[];
  conflicts: ExtractedConflict[];
  warnings: string[];
}

export interface ExtractionSummaryField {
  key: string;
  label: string;
  displayValue: string | null;
  confidence: "high" | "medium" | "low";
  evidence: string | null;
  note: string | null;
}

export interface ExtractionSummary {
  extractedCount: number;
  missingOrUncertainCount: number;
  extractedFields: ExtractionSummaryField[];
  missingOrUncertainFields: Array<{ key: string; label: string; reason: string }>;
  manualOnlyFieldsCount: number;
}

export interface DocumentExtractionResponse {
  extraction: MappedPropertyExtraction;
  summary: ExtractionSummary;
  meta: {
    aiProvider: string;
    model: string;
    fileName: string;
    fileSizeBytes?: number;
    fileType: string;
    pageCount: number;
    ocrUsed: boolean;
    parserNotes: string[];
  };
}

export type AdminPropertySortBy = "lastUpdated" | "price" | "propertyType" | "location" | "beds" | "status";
export type AdminPropertySortDir = "asc" | "desc";

export interface AdminPropertyListItem {
  propertyId: number;
  propertyRef: string;
  title: string;
  propertyTypeId: number;
  propertyType: string;
  town: string | null;
  area: string | null;
  postcode: string | null;
  address: string | null;
  publicPrice: number | null;
  originalPrice: number | null;
  bedrooms: number;
  bathrooms: number;
  statusId: number;
  status: string;
  display: boolean;
  numPhotos: number;
  thumbnailUrl: string | null;
  lastUpdated: string | null;
}

export interface AdminPropertyListResponse {
  items: AdminPropertyListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminPropertyListFilters {
  propertyTypeId: string;
  statusId: string;
  countryId: string;
  regionId: string;
  areaId: string;
  postcodeId: string;
  minPrice: string;
  maxPrice: string;
  minBedrooms: string;
  minBathrooms: string;
}

export interface AdminPropertyDetail {
  propertyId: number;
  propertyRef: string;
  vendorId: number;
  vendorName: string | null;
  propertyTypeId: number;
  propertyPartnerReference: string;
  statusId: number;
  countryId: number;
  regionId: number;
  areaId: number;
  postcodeId: number;
  catastroTaxValue: string;
  listedByContactId: number;
  agentId: number;
  cadastralRef: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  locationId: number;
  viewsId: number;
  bedrooms: number;
  bathrooms: number;
  yearConstructed: number | null;
  plotSqm: number | null;
  builtSqm: number | null;
  terraceSqm: number | null;
  enSuiteSqm: number | null;
  annualIbi: number | null;
  annualRubbish: number | null;
  communityFees: number | null;
  vendorPriceNet: number | null;
  originalPrice: number | null;
  publicPrice: number | null;
  youtubeVideoId: string;
  doorKey: string;
  partnerId: number;
  vendorLawyerId: number;
  display?: boolean;
  numPhotos?: number;
  createDate?: string | null;
  lastUpdated?: string | null;
  descriptions: Array<{
    languageId: number;
    shortDescription: string;
    mainDescription: string;
    enTranslation: boolean;
  }>;
  featureIds: number[];
}

export interface PropertySearchItem {
  propertyId: number;
  propertyRef: string;
  address: string | null;
  publicPrice: number | null;
  propertyType: string | null;
  status: string | null;
  area: string | null;
  town: string | null;
}

export interface PropertyFormState {
  propertyId?: number;
  propertyRef?: string;
  vendorId: string;
  vendorName: string;
  propertyTypeId: string;
  propertyPartnerReference: string;
  statusId: string;
  countryId: string;
  regionId: string;
  areaId: string;
  postcodeId: string;
  catastroTaxValue: string;
  listedByContactId: string;
  agentId: string;
  cadastralRef: string;
  address: string;
  latitude: string;
  longitude: string;
  locationId: string;
  viewsId: string;
  bedrooms: string;
  bathrooms: string;
  yearConstructed: string;
  plotSqm: string;
  builtSqm: string;
  terraceSqm: string;
  enSuiteSqm: string;
  annualIbi: string;
  annualRubbish: string;
  communityFees: string;
  vendorPriceNet: string;
  originalPrice: string;
  publicPrice: string;
  youtubeVideoId: string;
  doorKey: string;
  partnerId: string;
  vendorLawyerId: string;
  descriptions: Record<
    number,
    {
      shortDescription: string;
      mainDescription: string;
      enTranslation: boolean;
    }
  >;
  featureIds: number[];
}

export interface PropertyImageItem {
  index: number;
  fileName: string;
  url: string;
  remoteUrl: string;
  isPrimary: boolean;
  source: "local" | "remote";
}

export interface PropertyImagesResponse {
  propertyId: number;
  propertyRef: string;
  numPhotos: number;
  images: PropertyImageItem[];
}

export interface PropertyDocumentFolderItem {
  path: string;
  name: string;
  parentPath: string;
  depth: number;
  documentCount: number;
}

export interface PropertyDocumentItem {
  docId: number;
  propertyRef: string;
  partnerId: number;
  partnerName: string | null;
  folderPath: string;
  fileName: string | null;
  fileType: string | null;
  sizeBytes: number | null;
  uploadedAt: string | null;
  hasFile: boolean;
}

export interface PropertyDocumentsExplorerResponse {
  propertyId: number;
  propertyRef: string;
  isIssue: boolean;
  iaContract: boolean;
  emailConfigured: boolean;
  folders: PropertyDocumentFolderItem[];
  documents: PropertyDocumentItem[];
}

export interface PropertyHistoryItem {
  historyId: number;
  propertyRef: string;
  createDate: string | null;
  typeId: number;
  typeName: string;
  historyText: string;
  modifiedById: number | null;
  modifiedByName: string | null;
  buyerId: number | null;
  buyerName: string | null;
  priceChanged: boolean;
  oldPrice: number | null;
  newPrice: number | null;
}

export interface PropertyHistoryTypeOption {
  id: number;
  name: string;
}

export interface PropertyHistoryResponse {
  items: PropertyHistoryItem[];
  historyTypes: PropertyHistoryTypeOption[];
}

export interface PropertyEvaluationScores {
  generalImpression: number;
  valueForMoney: number;
  accessToTheProperty: number;
  location: number;
  evaluationView: number;
  outsideSpace: number;
  closeToAmenities: number;
  generalStructure: number;
  roofStructure: number;
  houseLayout: number;
  publicTransport: number;
  cleanAndTidy: number;
}

export interface PropertyEvaluationItem extends PropertyEvaluationScores {
  evaluationId: number;
  propertyId: number;
  contactId: number;
  buyerId: number;
  userType: "User" | "Buyer";
  userName: string | null;
  comments: string;
  dateCreated: string | null;
  dateModified: string | null;
}

export interface PropertyEvaluationResponse {
  items: PropertyEvaluationItem[];
  averages: {
    generalImpression: number;
    evaluationView: number;
    generalStructure: number;
    valueForMoney: number;
    outsideSpace: number;
    roofStructure: number;
    location: number;
    closeToAmenities: number;
    cleanAndTidy: number;
  };
}
