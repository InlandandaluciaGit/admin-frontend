"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { Icon } from "@/components/ui/Icon";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { cn } from "@/lib/cn";
import {
  deletePropertyImage,
  fetchPropertyImages,
  reorderPropertyImages,
  uploadPropertyImages,
} from "@/services/propertyForm.service";
import type { PropertyImageItem } from "@/types/propertyForm";

interface PropertyImagesTabProps {
  propertyId?: number;
  propertyRef?: string;
  queuedImages: File[];
  onChangeQueuedImages: (files: File[]) => void;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export function PropertyImagesTab({
  propertyId,
  propertyRef,
  queuedImages,
  onChangeQueuedImages,
}: PropertyImagesTabProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<PropertyImageItem[]>([]);
  const [loadedPropertyId, setLoadedPropertyId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<{ url: string; title: string } | null>(null);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  useEscapeKey(() => setPreviewItem(null), Boolean(previewItem));

  const loading = Boolean(propertyId && loadedPropertyId !== propertyId && !error);

  useEffect(() => {
    if (!propertyId) return;
    let active = true;
    fetchPropertyImages(propertyId)
      .then((res) => {
        if (!active) return;
        setImages(res.images);
        setFailedUrls({});
        setError(null);
        setLoadedPropertyId(propertyId);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load property images.");
        setLoadedPropertyId(propertyId);
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  // Object URLs for unsaved queued files in Add Property mode
  const queuedPreviews = useMemo(
    () =>
      queuedImages.map((file, idx) => ({
        index: idx + 1,
        file,
        url: URL.createObjectURL(file),
      })),
    [queuedImages],
  );

  useEffect(() => {
    return () => {
      for (const item of queuedPreviews) URL.revokeObjectURL(item.url);
    };
  }, [queuedPreviews]);

  const validateFiles = (list: FileList | File[]): File[] => {
    const valid: File[] = [];
    for (const file of Array.from(list)) {
      const extOk = /\.(jpe?g|png|webp)$/i.test(file.name);
      if (!ALLOWED_MIME.has(file.type) && !extOk) {
        setError(`Skipped "${file.name}" — only JPG, JPEG, PNG, or WEBP images are supported.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError(`Skipped "${file.name}" — exceeds 10 MB per image limit.`);
        continue;
      }
      valid.push(file);
    }
    return valid;
  };

  const handleFilesSelected = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setError(null);
    setStatusMessage(null);
    const valid = validateFiles(list);
    if (valid.length === 0) return;

    if (!propertyId) {
      onChangeQueuedImages([...queuedImages, ...valid].slice(0, 32));
      setStatusMessage(`${valid.length} image(s) queued — they will upload automatically when you save the property.`);
      return;
    }

    setBusy(true);
    try {
      const res = await uploadPropertyImages(propertyId, valid);
      setImages(res.images);
      setFailedUrls({});
      setStatusMessage(`Uploaded ${valid.length} image${valid.length === 1 ? "" : "s"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload images.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleMove = async (fromIndex: number, toIndex: number) => {
    if (!propertyId) {
      const next = [...queuedImages];
      const [moved] = next.splice(fromIndex - 1, 1);
      next.splice(toIndex - 1, 0, moved);
      onChangeQueuedImages(next);
      return;
    }
    if (toIndex < 1 || toIndex > images.length || fromIndex === toIndex) return;

    const order = images.map((img) => img.index);
    const [moved] = order.splice(fromIndex - 1, 1);
    order.splice(toIndex - 1, 0, moved);

    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await reorderPropertyImages(propertyId, order);
      setImages(res.images);
      setFailedUrls({});
      setStatusMessage(toIndex === 1 ? "Updated primary image." : "Image order updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reorder images.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (index: number) => {
    if (!propertyId) {
      onChangeQueuedImages(queuedImages.filter((_, i) => i !== index - 1));
      return;
    }
    setBusy(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await deletePropertyImage(propertyId, index);
      setImages(res.images);
      setFailedUrls({});
      setStatusMessage("Image removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete image.");
    } finally {
      setBusy(false);
    }
  };

  const totalCount = propertyId ? images.length : queuedPreviews.length;

  return (
    <div className="space-y-5 pt-2">
      <div>
        <h3 className="text-[15px] font-bold tracking-tight text-fg">
          Property Images {propertyRef ? <span className="font-medium text-fg-muted">({propertyRef})</span> : null}
        </h3>
        <p className="mt-0.5 text-xs text-fg-muted">
          {loading
            ? "Loading attached images..."
            : `${totalCount} image${totalCount === 1 ? "" : "s"} ${propertyId ? "attached" : "queued for upload"}. Image #1 is used as the primary listing photo.`}
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => void handleFilesSelected(e.target.files)}
      />

      {error ? <Alert tone="error">{error}</Alert> : null}
      {statusMessage ? <Alert tone="info">{statusMessage}</Alert> : null}

      {loading ? (
        <GlobalLoader variant="content" className="py-12" />
      ) : (
        <>
          {/* Upload Dropzone: crisp full-width bar when images exist, spacious centered dropzone when empty */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => !busy && inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !busy) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={cn(
              "w-full cursor-pointer rounded-xl border border-dashed transition-colors",
              dragActive ? "border-brand-500 bg-brand-50/60" : "border-border-strong bg-surface-muted/30 hover:bg-surface-muted/60",
              totalCount > 0
                ? "flex flex-col gap-3 px-5 py-4 text-left sm:flex-row sm:items-center sm:justify-between"
                : "flex flex-col items-center justify-center px-6 py-12 text-center",
            )}
          >
            <div className={cn("flex items-center gap-3.5", totalCount === 0 && "flex-col gap-3")}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-brand-600 shadow-2xs">
                <Icon name="image" size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-fg">
                  {totalCount > 0 ? "Drop more images here or click to add" : "Drag & drop property photos here, or click to browse"}
                </p>
                <p className="mt-0.5 text-xs text-fg-muted">
                  JPG, JPEG, PNG or WEBP · up to 10 MB per image · max 20 images per upload
                </p>
              </div>
            </div>
            {totalCount > 0 ? (
              <span className="inline-flex shrink-0 items-center justify-center self-start rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-brand-700 shadow-2xs sm:self-center">
                {busy ? "Uploading..." : "Browse files"}
              </span>
            ) : null}
          </div>

          {totalCount > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {(propertyId ? images : queuedPreviews).map((item) => {
                const idx = item.index;
                const title = "fileName" in item ? item.fileName : item.file.name;
                const imgUrl = item.url;
                const isPrimary = idx === 1;
                const hasFailed = failedUrls[imgUrl];

                return (
                  <div
                    key={`${idx}-${title}`}
                    className={cn(
                      "group flex flex-col overflow-hidden rounded-xl border bg-surface transition-shadow hover:shadow-card",
                      isPrimary ? "border-brand-400 ring-1 ring-brand-200" : "border-border",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewItem({ url: imgUrl, title })}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted text-left focus:outline-none"
                    >
                      {hasFailed ? (
                        <div className="flex size-full flex-col items-center justify-center gap-1 text-xs text-fg-subtle">
                          <Icon name="image" size={22} />
                          <span>Preview unavailable</span>
                        </div>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imgUrl}
                          alt={title}
                          loading="lazy"
                          onError={() => setFailedUrls((prev) => ({ ...prev, [imgUrl]: true }))}
                          className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        />
                      )}
                      <span
                        className={cn(
                          "absolute top-2 left-2 rounded-md px-2 py-0.5 text-[10.5px] font-semibold shadow-xs",
                          isPrimary ? "bg-brand-600 text-white" : "bg-surface/90 text-fg backdrop-blur-xs",
                        )}
                      >
                        {isPrimary ? "Primary" : `#${idx}`}
                      </span>
                    </button>

                    <div className="flex flex-col gap-2 p-2.5">
                      <p className="truncate text-xs font-medium text-fg" title={title}>
                        {title}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border pt-2 text-[11px] font-semibold">
                        <div className="flex items-center gap-2">
                          {!isPrimary ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleMove(idx, 1)}
                              className="text-brand-700 hover:underline disabled:opacity-40"
                            >
                              Set Primary
                            </button>
                          ) : (
                            <span className="text-fg-subtle">Cover photo</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {idx > 1 ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleMove(idx, idx - 1)}
                              className="flex size-7 items-center justify-center rounded-md border border-border bg-surface text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg disabled:opacity-40"
                              aria-label="Move image left"
                              title="Move left"
                            >
                              <Icon name="chevronLeft" size={14} />
                            </button>
                          ) : null}
                          {idx < totalCount ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleMove(idx, idx + 1)}
                              className="flex size-7 items-center justify-center rounded-md border border-border bg-surface text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg disabled:opacity-40"
                              aria-label="Move image right"
                              title="Move right"
                            >
                              <Icon name="chevronRight" size={14} />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDelete(idx)}
                            className="flex size-7 items-center justify-center rounded-md border border-border bg-surface text-danger-600 transition-colors hover:border-danger-200 hover:bg-danger-50 disabled:opacity-40"
                            aria-label="Delete image"
                            title="Delete image"
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </>
      )}

      {/* Image Preview Lightbox */}
      {previewItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/70 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewItem(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={previewItem.title}
        >
          <div className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-xl border border-border bg-surface shadow-popover">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <span className="text-xs font-semibold text-fg">{previewItem.title}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewItem(null)}>
                Close
              </Button>
            </div>
            <div className="bg-surface-muted/40 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewItem.url} alt={previewItem.title} className="max-h-[78vh] w-auto rounded-lg object-contain" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
