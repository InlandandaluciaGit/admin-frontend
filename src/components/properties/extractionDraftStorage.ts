import type { DocumentExtractionResponse } from "@/types/propertyForm";

const STORAGE_KEY = "inland_pending_property_extraction_v1";

export function savePendingExtraction(result: DocumentExtractionResponse): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(result));
}

export function loadPendingExtraction(): DocumentExtractionResponse | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DocumentExtractionResponse;
  } catch {
    return null;
  }
}

export function clearPendingExtraction(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(STORAGE_KEY);
}
