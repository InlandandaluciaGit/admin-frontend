"use client";

import { useMemo, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { cn } from "@/lib/cn";
import { extractPropertyDocument } from "@/services/propertyForm.service";
import type { DocumentExtractionResponse, PropertyLookups } from "@/types/propertyForm";

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["pdf", "doc", "docx"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

interface PropertyDocumentUploadModalProps {
  open: boolean;
  lookups: PropertyLookups;
  onClose: () => void;
  onApply: (extraction: DocumentExtractionResponse) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
}

function validateDocumentFile(file: File): string | null {
  const ext = getExtension(file.name);
  const extAllowed = ALLOWED_EXTENSIONS.has(ext);
  const mimeAllowed = !file.type || ALLOWED_MIME_TYPES.has(file.type.toLowerCase());

  if (!extAllowed || (!mimeAllowed && file.type.startsWith("image/"))) {
    return "Unsupported file format. Only PDF, DOC, and DOCX documents are accepted.";
  }
  if (file.size === 0) {
    return "The selected file is empty. Please choose a valid document.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `File exceeds the maximum allowed size of 20 MB (${formatBytes(file.size)} selected).`;
  }
  return null;
}

function ConfidenceBadge({ confidence }: { confidence: "high" | "medium" | "low" }) {
  if (confidence === "high") return <Badge tone="success">High</Badge>;
  if (confidence === "medium") return <Badge tone="warning">Medium</Badge>;
  return <Badge tone="neutral">Low confidence</Badge>;
}

export function PropertyDocumentUploadModal({
  open,
  lookups,
  onClose,
  onApply,
}: PropertyDocumentUploadModalProps) {
  if (!open) return null;
  return <PropertyDocumentUploadDialog lookups={lookups} onClose={onClose} onApply={onApply} />;
}

function PropertyDocumentUploadDialog({
  lookups,
  onClose,
  onApply,
}: Omit<PropertyDocumentUploadModalProps, "open">) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentExtractionResponse | null>(null);

  useEscapeKey(() => {
    if (!extracting) onClose();
  }, true);
  useBodyScrollLock(true);

  const handleSelectFile = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const validationError = validateDocumentFile(file);
    if (validationError) {
      setSelectedFile(null);
      setError(validationError);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setSelectedFile(file);
    setResult(null);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleExtract = async () => {
    if (!selectedFile || extracting) return;
    setExtracting(true);
    setError(null);
    try {
      const response = await extractPropertyDocument(selectedFile);
      const hasAnyData =
        response.summary.extractedCount > 0 ||
        response.extraction.descriptions.some((d) => d.shortDescription || d.mainDescription) ||
        response.extraction.features.length > 0;

      if (!hasAnyData) {
        setError(
          "No extractable property fields, descriptions or features were found in this document. Please check the file contents or try another document.",
        );
        return;
      }
      setResult(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Extraction failed. Please verify the document is readable and try again.",
      );
    } finally {
      setExtracting(false);
    }
  };

  const languageNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const l of lookups.languages) map.set(l.id, `${l.name} (${l.code})`);
    return map;
  }, [lookups.languages]);

  const lowConfidenceFields = useMemo(
    () => (result ? result.summary.extractedFields.filter((f) => f.confidence === "low") : []),
    [result],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/45 p-4 sm:p-6 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !extracting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-doc-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-popover">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div>
            <h2 id="upload-doc-modal-title" className="text-lg font-bold tracking-tight text-fg">
              Upload Property Document
            </h2>
            <p className="mt-0.5 text-sm text-fg-muted">
              Upload a property document to automatically extract property information and fill in the relevant property fields.
            </p>
          </div>
          <button
            type="button"
            disabled={extracting}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg disabled:opacity-40"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {error ? (
            <Alert tone="error" title="Could not process document">
              <p>{error}</p>
            </Alert>
          ) : null}

          {!result ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => handleSelectFile(e.target.files?.[0])}
              />

              {/* Drag & Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!extracting) setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (!extracting) handleSelectFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center transition-colors",
                  dragActive
                    ? "border-brand-500 bg-brand-50/50"
                    : "border-border-strong bg-surface-muted/25",
                )}
              >
                <span
                  className="flex size-14 items-center justify-center rounded-xl border border-border bg-surface text-brand-600 shadow-2xs"
                  aria-hidden="true"
                >
                  <Icon name="upload" size={24} />
                </span>

                <p className="mt-4 text-base font-semibold text-fg">Drag and drop your document here</p>
                <p className="mt-1 text-sm text-fg-muted">
                  or browse files · Supported formats: PDF, DOC, DOCX · Max size: 20 MB
                </p>

                <div className="mt-5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={extracting}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {selectedFile ? "Replace Document" : "Choose Document"}
                  </Button>
                </div>
              </div>

              {/* Selected File Summary */}
              {selectedFile ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-muted/30 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                      <Icon name="fileText" size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-fg">{selectedFile.name}</p>
                      <p className="text-xs text-fg-muted">
                        {getExtension(selectedFile.name).toUpperCase()} · {formatBytes(selectedFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={handleClearFile}
                    className="shrink-0 text-xs font-semibold text-danger-600 hover:underline disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            /* Step 2: Review Extracted Information */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted/30 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge tone="brand">{result.meta.fileName}</Badge>
                  <Badge tone="neutral">{result.meta.fileType}</Badge>
                  <span className="font-medium text-fg">
                    {result.summary.extractedCount} field{result.summary.extractedCount === 1 ? "" : "s"}
                  </span>
                  <span className="text-fg-muted">·</span>
                  <span className="font-medium text-fg">
                    {result.extraction.descriptions.length} language{result.extraction.descriptions.length === 1 ? "" : "s"}
                  </span>
                  <span className="text-fg-muted">·</span>
                  <span className="font-medium text-fg">
                    {result.extraction.features.length} feature{result.extraction.features.length === 1 ? "" : "s"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  Change Document
                </button>
              </div>

              {lowConfidenceFields.length > 0 || result.summary.missingOrUncertainFields.length > 0 ? (
                <Alert
                  tone="warning"
                  title="Review low-confidence or missing fields"
                >
                  <p className="text-xs">
                    {lowConfidenceFields.length > 0
                      ? `${lowConfidenceFields.length} field(s) had low extraction confidence. `
                      : ""}
                    {result.summary.missingOrUncertainFields.length > 0
                      ? `${result.summary.missingOrUncertainFields.length} field(s) were not found in the document and will stay empty.`
                      : ""}
                  </p>
                </Alert>
              ) : null}

              {result.extraction.conflicts.length > 0 ? (
                <Alert tone="error" title={`Conflicting values detected (${result.extraction.conflicts.length})`}>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                    {result.extraction.conflicts.map((c, idx) => (
                      <li key={`${c.field}-${idx}`}>
                        <strong>{c.field}:</strong> [{c.candidates.join(" vs ")}] — {c.reason}
                      </li>
                    ))}
                  </ul>
                </Alert>
              ) : null}

              {/* Extracted General Fields Table */}
              {result.summary.extractedFields.length > 0 ? (
                <div>
                  <h3 className="mb-2 text-xs font-bold tracking-wide text-fg-muted uppercase">Extracted Fields</h3>
                  <div className="overflow-hidden rounded-lg border border-border">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-surface-muted/40 text-fg-muted">
                          <th className="px-3 py-2 font-semibold">Field</th>
                          <th className="px-3 py-2 font-semibold">Extracted Value</th>
                          <th className="px-3 py-2 text-right font-semibold">Confidence</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-surface">
                        {result.summary.extractedFields.map((field) => (
                          <tr key={field.key}>
                            <td className="px-3 py-2 font-medium text-fg">{field.label}</td>
                            <td className="px-3 py-2 text-fg">
                              <span>{field.displayValue || "—"}</span>
                              {field.note ? (
                                <span className="ml-1.5 text-[11px] text-warning-700">({field.note})</span>
                              ) : null}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <ConfidenceBadge confidence={field.confidence} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {/* Extracted Descriptions */}
              {result.extraction.descriptions.length > 0 ? (
                <div>
                  <h3 className="mb-2 text-xs font-bold tracking-wide text-fg-muted uppercase">
                    Descriptions ({result.extraction.descriptions.length})
                  </h3>
                  <div className="divide-y divide-border rounded-lg border border-border bg-surface">
                    {result.extraction.descriptions.map((desc) => (
                      <div key={desc.languageId} className="space-y-1 p-3 text-xs">
                        <p className="font-semibold text-fg">
                          {languageNames.get(desc.languageId) ?? desc.languageCode}
                        </p>
                        {desc.shortDescription ? (
                          <p className="text-fg-muted">
                            <strong className="text-fg">Short:</strong> {desc.shortDescription}
                          </p>
                        ) : null}
                        {desc.mainDescription ? (
                          <p className="line-clamp-3 text-fg-muted">
                            <strong className="text-fg">Main:</strong> {desc.mainDescription}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Extracted Features */}
              {result.extraction.features.length > 0 ? (
                <div>
                  <h3 className="mb-2 text-xs font-bold tracking-wide text-fg-muted uppercase">
                    Matched Features ({result.extraction.features.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {result.extraction.features.map((feat) => (
                      <Badge key={feat.featuresId} tone={feat.confidence === "low" ? "neutral" : "brand"}>
                        {feat.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Missing / Uncertain Fields */}
              {result.summary.missingOrUncertainFields.length > 0 ? (
                <div>
                  <h3 className="mb-1.5 text-xs font-bold tracking-wide text-fg-muted uppercase">
                    Not Found in Document ({result.summary.missingOrUncertainFields.length})
                  </h3>
                  <p className="text-xs leading-relaxed text-fg-muted">
                    {result.summary.missingOrUncertainFields.map((m) => m.label).join(" · ")}
                  </p>
                </div>
              ) : null}

              <p className="text-[11px] text-fg-muted">
                Applying will fill empty fields without overwriting your manually entered values unless confirmed.
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-border bg-surface-muted/30 px-6 py-3.5">
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={extracting}
            onClick={onClose}
          >
            Cancel
          </Button>
          {!result ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={!selectedFile || extracting}
              isLoading={extracting}
              loadingText="Extracting..."
              onClick={() => void handleExtract()}
            >
              Extract Property Details
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => onApply(result)}
            >
              Apply to Form
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
