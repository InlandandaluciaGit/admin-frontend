import { ADMIN_API_PREFIX } from "@/config/env";
import type {
  AdminPropertyDetail,
  AdminPropertyListFilters,
  AdminPropertyListResponse,
  AdminPropertySortBy,
  AdminPropertySortDir,
  DocumentExtractionResponse,
  NamedLookup,
  PropertyDocumentsExplorerResponse,
  PropertyEvaluationResponse,
  PropertyEvaluationScores,
  PropertyHistoryResponse,
  PropertyImagesResponse,
  PropertyLookups,
  PropertySearchItem,
} from "@/types/propertyForm";

const BASE = `${ADMIN_API_PREFIX}/properties`;

export class PropertyApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly issues?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.name = "PropertyApiError";
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new PropertyApiError(
      payload?.message || "Request failed.",
      res.status,
      payload?.error,
      payload?.issues,
    );
  }
  return payload.data as T;
}

export async function fetchAdminPropertiesList(
  params: {
    q?: string;
    filters: AdminPropertyListFilters;
    sortBy: AdminPropertySortBy;
    sortDir: AdminPropertySortDir;
    page: number;
    pageSize: number;
  },
  signal?: AbortSignal,
): Promise<AdminPropertyListResponse> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.filters.propertyTypeId) qs.set("propertyTypeId", params.filters.propertyTypeId);
  if (params.filters.statusId) qs.set("statusId", params.filters.statusId);
  if (params.filters.countryId) qs.set("countryId", params.filters.countryId);
  if (params.filters.regionId) qs.set("regionId", params.filters.regionId);
  if (params.filters.areaId) qs.set("areaId", params.filters.areaId);
  if (params.filters.postcodeId) qs.set("postcodeId", params.filters.postcodeId);
  if (params.filters.minPrice.trim()) qs.set("minPrice", params.filters.minPrice.trim());
  if (params.filters.maxPrice.trim()) qs.set("maxPrice", params.filters.maxPrice.trim());
  if (params.filters.minBedrooms) qs.set("minBedrooms", params.filters.minBedrooms);
  if (params.filters.minBathrooms) qs.set("minBathrooms", params.filters.minBathrooms);
  qs.set("sortBy", params.sortBy);
  qs.set("sortDir", params.sortDir);
  qs.set("page", String(params.page));
  qs.set("pageSize", String(params.pageSize));

  return requestJson<AdminPropertyListResponse>(`${BASE}?${qs.toString()}`, {
    headers: { Accept: "application/json" },
    signal,
  });
}

const LOOKUP_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedLookupsEntry: { data: PropertyLookups; expiresAt: number } | null = null;
let inflightLookups: Promise<PropertyLookups> | null = null;
let cachedVendorsEntry: { data: NamedLookup[]; expiresAt: number } | null = null;
let inflightVendors: Promise<NamedLookup[]> | null = null;

export function getCachedPropertyLookups(): PropertyLookups | null {
  if (!cachedLookupsEntry || cachedLookupsEntry.expiresAt < Date.now()) return null;
  return cachedLookupsEntry.data;
}

export function getCachedVendors(): NamedLookup[] | null {
  if (!cachedVendorsEntry || cachedVendorsEntry.expiresAt < Date.now()) return null;
  return cachedVendorsEntry.data;
}

export async function fetchPropertyLookups(): Promise<PropertyLookups> {
  const cached = getCachedPropertyLookups();
  if (cached) return cached;
  if (!inflightLookups) {
    inflightLookups = requestJson<PropertyLookups>(`${BASE}/lookups`, {
      headers: { Accept: "application/json" },
    })
      .then((data) => {
        cachedLookupsEntry = { data, expiresAt: Date.now() + LOOKUP_CACHE_TTL_MS };
        return data;
      })
      .finally(() => {
        inflightLookups = null;
      });
  }
  return inflightLookups;
}

export async function searchVendors(q: string): Promise<NamedLookup[]> {
  const trimmed = q.trim();
  if (!trimmed) {
    const cached = getCachedVendors();
    if (cached) return cached;
    if (!inflightVendors) {
      const params = new URLSearchParams({ q: "" });
      inflightVendors = requestJson<NamedLookup[]>(`${BASE}/vendors?${params.toString()}`, {
        headers: { Accept: "application/json" },
      })
        .then((data) => {
          cachedVendorsEntry = { data, expiresAt: Date.now() + LOOKUP_CACHE_TTL_MS };
          return data;
        })
        .finally(() => {
          inflightVendors = null;
        });
    }
    return inflightVendors;
  }

  const params = new URLSearchParams({ q: trimmed });
  return requestJson<NamedLookup[]>(`${BASE}/vendors?${params.toString()}`, {
    headers: { Accept: "application/json" },
  });
}

export async function searchPropertiesForEdit(q: string): Promise<PropertySearchItem[]> {
  const params = new URLSearchParams({ q });
  return requestJson<PropertySearchItem[]>(`${BASE}/search?${params.toString()}`, {
    headers: { Accept: "application/json" },
  });
}

export async function fetchPropertyById(id: number): Promise<AdminPropertyDetail> {
  return requestJson<AdminPropertyDetail>(`${BASE}/${id}`, {
    headers: { Accept: "application/json" },
  });
}

export async function previewNextPropertyRef(propertyTypeId: number): Promise<string | null> {
  const res = await requestJson<{ nextRef: string | null }>(`${BASE}/next-ref?propertyTypeId=${propertyTypeId}`, {
    headers: { Accept: "application/json" },
  });
  return res.nextRef;
}

export async function extractPropertyDocument(file: File): Promise<DocumentExtractionResponse> {
  const formData = new FormData();
  formData.append("document", file);
  return requestJson<DocumentExtractionResponse>(`${BASE}/extract-document`, {
    method: "POST",
    body: formData,
  });
}

export async function saveProperty(
  body: Record<string, unknown>,
  propertyId?: number,
): Promise<{ propertyId: number; propertyRef: string }> {
  const url = propertyId ? `${BASE}/${propertyId}` : BASE;
  return requestJson<{ propertyId: number; propertyRef: string }>(url, {
    method: propertyId ? "PUT" : "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });
}

export async function fetchPropertyImages(propertyId: number): Promise<PropertyImagesResponse> {
  return requestJson<PropertyImagesResponse>(`${BASE}/${propertyId}/images`, {
    headers: { Accept: "application/json" },
  });
}

export async function uploadPropertyImages(propertyId: number, files: File[]): Promise<PropertyImagesResponse> {
  const formData = new FormData();
  for (const f of files) formData.append("images", f);
  return requestJson<PropertyImagesResponse>(`${BASE}/${propertyId}/images`, {
    method: "POST",
    body: formData,
  });
}

export async function reorderPropertyImages(propertyId: number, order: number[]): Promise<PropertyImagesResponse> {
  return requestJson<PropertyImagesResponse>(`${BASE}/${propertyId}/images/reorder`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ order }),
  });
}

export async function deletePropertyImage(propertyId: number, index: number): Promise<PropertyImagesResponse> {
  return requestJson<PropertyImagesResponse>(`${BASE}/${propertyId}/images/${index}`, {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });
}

export async function fetchPropertyDocuments(propertyId: number): Promise<PropertyDocumentsExplorerResponse> {
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents`, {
    headers: { Accept: "application/json" },
  });
}

export async function uploadPropertyDocument(
  propertyId: number,
  file: File,
  folderPath = "",
): Promise<PropertyDocumentsExplorerResponse> {
  return uploadPropertyDocuments(propertyId, [file], folderPath);
}

export async function uploadPropertyDocuments(
  propertyId: number,
  files: File[],
  folderPath = "",
): Promise<PropertyDocumentsExplorerResponse> {
  const formData = new FormData();
  if (folderPath) {
    formData.append("folderPath", folderPath);
  }
  for (const file of files) {
    formData.append("documents", file);
  }
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents`, {
    method: "POST",
    body: formData,
  });
}

export async function createPropertyDocumentFolder(
  propertyId: number,
  parentFolderPath: string,
  name: string,
): Promise<PropertyDocumentsExplorerResponse> {
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents/folders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ parentFolderPath, name }),
  });
}

export async function renamePropertyDocumentFolder(
  propertyId: number,
  folderPath: string,
  newName: string,
): Promise<PropertyDocumentsExplorerResponse> {
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents/folders`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ folderPath, newName }),
  });
}

export async function deletePropertyDocumentFolder(
  propertyId: number,
  folderPath: string,
): Promise<PropertyDocumentsExplorerResponse> {
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents/folders`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ folderPath }),
  });
}

export async function renamePropertyDocument(
  propertyId: number,
  docId: number,
  name: string,
): Promise<PropertyDocumentsExplorerResponse> {
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents/${docId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ name }),
  });
}

export async function movePropertyDocuments(
  propertyId: number,
  docIds: number[],
  targetFolderPath: string,
): Promise<PropertyDocumentsExplorerResponse> {
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ docIds, targetFolderPath }),
  });
}

export async function deletePropertyDocument(propertyId: number, docId: number): Promise<void> {
  await requestJson<{ deleted: boolean }>(`${BASE}/${propertyId}/documents/${docId}`, {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });
}

export async function deletePropertyDocumentsBulk(
  propertyId: number,
  docIds: number[],
): Promise<PropertyDocumentsExplorerResponse> {
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents/delete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ docIds }),
  });
}

export async function emailPropertyDocuments(
  propertyId: number,
  payload: { to: string[]; cc?: string[]; subject: string; message: string; docIds: number[] },
): Promise<{ sent: boolean; attachmentCount: number }> {
  return requestJson<{ sent: boolean; attachmentCount: number }>(`${BASE}/${propertyId}/documents/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function updatePropertyDocumentFlags(
  propertyId: number,
  flags: { isIssue: boolean; iaContract: boolean },
): Promise<PropertyDocumentsExplorerResponse> {
  return requestJson<PropertyDocumentsExplorerResponse>(`${BASE}/${propertyId}/documents/flags`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(flags),
  });
}

export function getPropertyDocumentUrl(propertyId: number, docId: number, inline = false): string {
  return `${BASE}/${propertyId}/documents/${docId}/file${inline ? "?inline=1" : ""}`;
}

export async function fetchPropertyHistory(propertyId: number): Promise<PropertyHistoryResponse> {
  return requestJson<PropertyHistoryResponse>(`${BASE}/${propertyId}/history`, {
    headers: { Accept: "application/json" },
  });
}

export async function addPropertyHistoryEntry(
  propertyId: number,
  body: { typeId: number; historyText: string },
): Promise<PropertyHistoryResponse> {
  return requestJson<PropertyHistoryResponse>(`${BASE}/${propertyId}/history`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
}

export async function fetchPropertyRatings(propertyId: number): Promise<PropertyEvaluationResponse> {
  return requestJson<PropertyEvaluationResponse>(`${BASE}/${propertyId}/ratings`, {
    headers: { Accept: "application/json" },
  });
}

export async function savePropertyRating(
  propertyId: number,
  body: PropertyEvaluationScores & { comments: string },
  evaluationId?: number,
): Promise<PropertyEvaluationResponse> {
  const url = evaluationId ? `${BASE}/${propertyId}/ratings/${evaluationId}` : `${BASE}/${propertyId}/ratings`;
  return requestJson<PropertyEvaluationResponse>(url, {
    method: evaluationId ? "PUT" : "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
}
