"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PageHeading } from "@/components/common/PageHeading";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { extractPropertyDocument, PropertyApiError } from "@/services/propertyForm.service";
import type { DocumentExtractionResponse } from "@/types/propertyForm";
import { savePendingExtraction } from "./extractionDraftStorage";

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTS = new Set(["pdf", "doc", "docx", "jpg", "jpeg", "png"]);
const ACCEPT_ATTR =
  ".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png";

type UploadStatus = "idle" | "selected" | "uploading" | "analyzed" | "error";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileExtension(name: string): string {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export function UploadPropertyModule() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentExtractionResponse | null>(null);

  const handleSelectFile = (file: File | null | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    setResult(null);

    const ext = getFileExtension(file.name);
    if (!ALLOWED_EXTS.has(ext)) {
      setSelectedFile(null);
      setStatus("error");
      setErrorMessage("Unsupported file format. Please select a PDF, DOC, DOCX, JPG, JPEG, or PNG document.");
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setStatus("error");
      setErrorMessage("The selected file is empty (0 bytes).");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setSelectedFile(null);
      setStatus("error");
      setErrorMessage("File exceeds the 20 MB maximum upload limit.");
      return;
    }

    setSelectedFile(file);
    setStatus("selected");
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setStatus("uploading");
    setErrorMessage(null);
    setResult(null);

    try {
      const response = await extractPropertyDocument(selectedFile);
      setResult(response);
      setStatus("analyzed");
    } catch (err) {
      setStatus("error");
      if (err instanceof PropertyApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Network interruption or unexpected error while analysing the document. Please try again.");
      }
    }
  };

  const handleContinueToAddProperty = () => {
    if (!result) return;
    savePendingExtraction(result);
    router.push("/properties/add?source=upload");
  };

  const statusBadge = {
    idle: { label: "Waiting for document", tone: "neutral" as const },
    selected: { label: "Ready to analyse", tone: "brand" as const },
    uploading: { label: "Uploading & analysing with AI...", tone: "accent" as const },
    analyzed: { label: "Extraction complete — ready for review", tone: "success" as const },
    error: { label: "Attention needed", tone: "danger" as const },
  }[status];

  return (
    <div className="flex flex-1 flex-col gap-6 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeading
          title="Upload Property Document"
          description="Upload a property brochure, ficha técnica, nota simple, or Catastro sheet to extract structured fields and review before filling Add Property."
        />
        <Link
          href="/properties/add"
          className="inline-flex h-10 items-center rounded-lg border border-border-strong bg-surface px-4 text-sm font-medium text-fg hover:bg-surface-muted"
        >
          Manual Add Property
        </Link>
      </div>

      {/* Step 1: Document Upload */}
      <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Icon name="upload" size={20} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-fg">1. Select Property Document</h2>
              <p className="text-xs text-fg-muted">
                Supported formats: PDF (text & scanned OCR), DOC, DOCX, JPG/JPEG, PNG · Max 20 MB
              </p>
            </div>
          </div>
          <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleSelectFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "mt-4 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
            dragOver ? "border-brand-500 bg-brand-50/70" : "border-border-strong bg-surface-muted/35",
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ATTR}
            className="hidden"
            onChange={(e) => handleSelectFile(e.target.files?.[0])}
          />

          <div className="flex size-12 items-center justify-center rounded-full bg-surface text-brand-600 shadow-xs">
            <Icon name="fileText" size={24} />
          </div>

          {selectedFile ? (
            <div className="flex flex-col items-center gap-1">
              <p className="text-sm font-semibold text-fg">{selectedFile.name}</p>
              <p className="text-xs text-fg-muted">
                Size: <strong>{formatBytes(selectedFile.size)}</strong> · Type:{" "}
                <strong>{getFileExtension(selectedFile.name).toUpperCase()}</strong>
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <p className="text-sm font-medium text-fg">Drag and drop your property document here</p>
              <p className="text-xs text-fg-muted">English & Spanish brochures, Catastro PDFs, Word specs, or scanned photos</p>
            </div>
          )}

          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              disabled={status === "uploading"}
              onClick={() => inputRef.current?.click()}
            >
              {selectedFile ? "Change File" : "Choose Document"}
            </Button>

            <Button
              type="button"
              variant="primary"
              isLoading={status === "uploading"}
              disabled={!selectedFile || status === "uploading"}
              onClick={handleAnalyze}
            >
              {status === "uploading" ? "Analysing Document..." : "Analyse Document"}
            </Button>
          </div>
        </div>

        {errorMessage ? (
          <Alert tone="error" title="Unable to extract property details" className="mt-4">
            <p>{errorMessage}</p>
          </Alert>
        ) : null}
      </section>

      {/* Step 2: Extraction Summary & Review */}
      {result ? (
        <section className="flex flex-col gap-5 rounded-xl border border-brand-200 bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-fg">2. AI Extraction Summary & Review</h2>
                <Badge tone="brand">
                  Provider: {result.meta.aiProvider} ({result.meta.model})
                </Badge>
                {result.meta.ocrUsed ? <Badge tone="accent">OCR Vision Applied</Badge> : null}
                {result.extraction.documentLanguage ? (
                  <Badge tone="neutral">Language: {result.extraction.documentLanguage}</Badge>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-fg-muted">
                Review all extracted fields, conflicts, and missing values below. No property is created until you review and click Save on the Add Property form.
              </p>
            </div>

            <Button type="button" variant="primary" onClick={handleContinueToAddProperty}>
              Continue to Add Property
            </Button>
          </div>

          {/* Summary Counters */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
              <p className="text-[11px] font-medium text-fg-muted uppercase">General Extracted</p>
              <p className="mt-1 text-xl font-bold text-fg">{result.summary.extractedCount}</p>
            </div>
            <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
              <p className="text-[11px] font-medium text-fg-muted uppercase">Missing / Uncertain</p>
              <p className="mt-1 text-xl font-bold text-warning-700">{result.summary.missingOrUncertainCount}</p>
            </div>
            <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
              <p className="text-[11px] font-medium text-fg-muted uppercase">Descriptions</p>
              <p className="mt-1 text-xl font-bold text-fg">{result.extraction.descriptions.length}</p>
            </div>
            <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
              <p className="text-[11px] font-medium text-fg-muted uppercase">Features Matched</p>
              <p className="mt-1 text-xl font-bold text-brand-700">{result.extraction.features.length}</p>
            </div>
            <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
              <p className="text-[11px] font-medium text-fg-muted uppercase">Conflicts Flagged</p>
              <p className={cn("mt-1 text-xl font-bold", result.extraction.conflicts.length ? "text-danger-600" : "text-fg")}>
                {result.extraction.conflicts.length}
              </p>
            </div>
          </div>

          {/* Conflicts & Warnings */}
          {result.extraction.conflicts.length > 0 ? (
            <Alert tone="error" title={`Conflicting values detected (${result.extraction.conflicts.length}) — left empty for manual selection`}>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                {result.extraction.conflicts.map((c, idx) => (
                  <li key={`${c.field}-${idx}`}>
                    <strong>{c.field}:</strong> [{c.candidates.join(" vs ")}] — {c.reason}
                  </li>
                ))}
              </ul>
            </Alert>
          ) : null}

          {result.extraction.warnings.length > 0 ? (
            <Alert tone="warning" title={`Review warnings (${result.extraction.warnings.length})`}>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                {result.extraction.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </Alert>
          ) : null}

          {/* Extracted vs Missing Fields */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <h3 className="mb-2 text-sm font-semibold text-fg">Extracted General Tab Fields</h3>
              {result.summary.extractedFields.length === 0 ? (
                <Alert tone="warning" title="No General Tab fields matched">
                  <p>No structured General tab fields could be confidently mapped from this document.</p>
                </Alert>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-surface-muted/60 text-[11px] font-semibold text-fg-muted uppercase">
                      <tr>
                        <th className="px-3 py-2">Field</th>
                        <th className="px-3 py-2">Extracted Value</th>
                        <th className="px-3 py-2">Confidence</th>
                        <th className="px-3 py-2">Document Evidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {result.summary.extractedFields.map((f) => (
                        <tr key={f.key} className="hover:bg-surface-muted/30">
                          <td className="px-3 py-2 font-medium text-fg">{f.label}</td>
                          <td className="px-3 py-2 text-brand-700 font-semibold">{f.displayValue}</td>
                          <td className="px-3 py-2">
                            <Badge tone={f.confidence === "high" ? "success" : f.confidence === "medium" ? "warning" : "neutral"}>
                              {f.confidence}
                            </Badge>
                          </td>
                          <td className="max-w-xs px-3 py-2 text-fg-muted">
                            {f.evidence ? <span title={f.evidence}>&ldquo;{f.evidence}&rdquo;</span> : "—"}
                            {f.note ? <span className="mt-0.5 block text-[11px] text-warning-700">{f.note}</span> : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-fg">
                Missing / Uncertain Fields ({result.summary.missingOrUncertainCount})
              </h3>
              <div className="max-h-96 overflow-y-auto rounded-lg border border-border bg-surface-muted/30 p-3">
                <ul className="space-y-2 text-xs">
                  {result.summary.missingOrUncertainFields.map((m) => (
                    <li key={m.key} className="border-b border-border/60 pb-1.5 last:border-b-0 last:pb-0">
                      <span className="font-medium text-fg">{m.label}</span>
                      <span className="block text-[11px] text-fg-muted">{m.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-2 text-[11px] text-fg-subtle">
                Manually managed fields (Vendor, Property Listed By, Agent, Door Key, Partner, Vendor&apos;s Lawyer) are not auto-filled unless explicitly requested on the form.
              </p>
            </div>
          </div>

          {/* Descriptions & Features Preview */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold text-fg">
                Extracted Descriptions ({result.extraction.descriptions.length})
              </h3>
              {result.extraction.descriptions.length === 0 ? (
                <p className="mt-2 text-xs text-fg-muted">No language descriptions extracted from this document.</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {result.extraction.descriptions.map((d) => (
                    <div key={d.languageId} className="rounded-md border border-border bg-surface-muted/30 p-3 text-xs">
                      <div className="flex items-center gap-2">
                        <Badge tone="brand">{d.languageCode}</Badge>
                        <span className="font-semibold text-fg">Mapped to Language ID {d.languageId}</span>
                      </div>
                      {d.shortDescription ? (
                        <p className="mt-1.5">
                          <strong className="text-fg-muted">Short:</strong> {d.shortDescription}
                        </p>
                      ) : null}
                      {d.mainDescription ? (
                        <p className="mt-1 line-clamp-4 text-fg-muted">
                          <strong>Main:</strong> {d.mainDescription}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold text-fg">
                Matched System Features ({result.extraction.features.length})
              </h3>
              {result.extraction.features.length === 0 ? (
                <p className="mt-2 text-xs text-fg-muted">No matching system features found in this document.</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.extraction.features.map((f) => (
                    <span
                      key={f.featuresId}
                      title={f.evidence ?? undefined}
                      className="inline-flex items-center gap-1.5 rounded-md border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800"
                    >
                      <span>{f.name}</span>
                      <span className="text-[10px] text-brand-600">#{f.featuresId}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="secondary" onClick={() => setResult(null)}>
              Reset Review
            </Button>
            <Button type="button" variant="primary" onClick={handleContinueToAddProperty}>
              Continue to Add Property
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
