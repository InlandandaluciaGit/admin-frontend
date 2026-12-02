"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import {
  createPropertyDocumentFolder,
  deletePropertyDocumentFolder,
  deletePropertyDocumentsBulk,
  emailPropertyDocuments,
  fetchPropertyDocuments,
  getPropertyDocumentUrl,
  movePropertyDocuments,
  renamePropertyDocument,
  renamePropertyDocumentFolder,
  updatePropertyDocumentFlags,
  uploadPropertyDocuments,
} from "@/services/propertyForm.service";
import type {
  PropertyDocumentFolderItem,
  PropertyDocumentItem,
  PropertyDocumentsExplorerResponse,
} from "@/types/propertyForm";

interface PropertyDocumentsTabProps {
  propertyId?: number;
  propertyRef?: string;
  queuedDocuments: File[];
  onChangeQueuedDocuments: (files: File[]) => void;
}

const ACCEPTED_DOCUMENT_TYPES =
  ".pdf,.doc,.docx,.txt,.csv,.rtf,.odt,.ods,.xls,.xlsx,.jpg,.jpeg,.png,.webp";

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getFileVisuals(fileType: string | null | undefined): {
  icon: IconName;
  badgeClass: string;
} {
  const ext = (fileType || "").toUpperCase();
  if (ext === "PDF") {
    return { icon: "fileText", badgeClass: "bg-danger-50 text-danger-700" };
  }
  if (ext === "DOC" || ext === "DOCX" || ext === "ODT" || ext === "RTF" || ext === "TXT") {
    return { icon: "fileText", badgeClass: "bg-brand-50 text-brand-700" };
  }
  if (ext === "XLS" || ext === "XLSX" || ext === "CSV" || ext === "ODS") {
    return { icon: "grid", badgeClass: "bg-success-50 text-success-700" };
  }
  if (ext === "JPG" || ext === "JPEG" || ext === "PNG" || ext === "WEBP") {
    return { icon: "image", badgeClass: "bg-warning-50 text-warning-700" };
  }
  return { icon: "paperclip", badgeClass: "bg-surface-muted text-fg-muted" };
}

function isPreviewable(fileType: string | null | undefined): boolean {
  const ext = (fileType || "").toUpperCase();
  return ext === "PDF" || ext === "JPG" || ext === "JPEG" || ext === "PNG" || ext === "WEBP" || ext === "TXT";
}

function triggerFileDownload(url: string, fileName?: string | null) {
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "document";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function parseEmailList(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = raw
    .split(/[,\s;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  for (const token of tokens) {
    if (emailRegex.test(token)) {
      if (!valid.includes(token)) valid.push(token);
    } else {
      invalid.push(token);
    }
  }
  return { valid, invalid };
}

type ActiveModalState =
  | { kind: "createFolder"; parentPath: string; value: string }
  | { kind: "renameFolder"; folderPath: string; value: string }
  | { kind: "renameDoc"; doc: PropertyDocumentItem; value: string }
  | { kind: "moveDocs"; docIds: number[]; targetFolderPath: string }
  | { kind: "deleteDocs"; docs: PropertyDocumentItem[] }
  | { kind: "deleteFolder"; folder: PropertyDocumentFolderItem }
  | {
      kind: "emailDocs";
      docs: PropertyDocumentItem[];
      to: string;
      cc: string;
      subject: string;
      message: string;
    }
  | null;

interface ContextMenuState {
  doc: PropertyDocumentItem;
  x: number;
  y: number;
}

export function PropertyDocumentsTab({
  propertyId,
  propertyRef,
  queuedDocuments,
  onChangeQueuedDocuments,
}: PropertyDocumentsTabProps) {
  const quickUploadInputRef = useRef<HTMLInputElement>(null);
  const stageFilesInputRef = useRef<HTMLInputElement>(null);
  const draftInputRef = useRef<HTMLInputElement>(null);

  const [explorer, setExplorer] = useState<PropertyDocumentsExplorerResponse | null>(null);
  const [loadedPropertyId, setLoadedPropertyId] = useState<number | null>(null);
  const [currentFolderPath, setCurrentFolderPath] = useState<string>("");
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({ "": true });
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [modal, setModal] = useState<ActiveModalState>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [rowMenuDocId, setRowMenuDocId] = useState<number | null>(null);

  const loading = Boolean(propertyId && loadedPropertyId !== propertyId && !error);

  useEffect(() => {
    if (!propertyId) return;
    let active = true;
    fetchPropertyDocuments(propertyId)
      .then((res) => {
        if (!active) return;
        setExplorer(res);
        setError(null);
        setLoadedPropertyId(propertyId);
        setSelectedDocIds([]);
        setCurrentFolderPath((prev) =>
          prev === "" || res.folders.some((f) => f.path === prev) ? prev : "",
        );
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load property documents.");
        setLoadedPropertyId(propertyId);
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  useEffect(() => {
    if (!contextMenu && rowMenuDocId === null) return;
    const handleGlobalClick = () => {
      setContextMenu(null);
      setRowMenuDocId(null);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setRowMenuDocId(null);
      }
    };
    window.addEventListener("click", handleGlobalClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("click", handleGlobalClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [contextMenu, rowMenuDocId]);

  useEffect(() => {
    if (!modal) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyAction) {
        setModal(null);
        setModalError(null);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [modal, busyAction]);

  const documents = useMemo(() => explorer?.documents ?? [], [explorer]);
  const folders = useMemo(() => explorer?.folders ?? [], [explorer]);

  const folderChildrenMap = useMemo(() => {
    const map = new Map<string, PropertyDocumentFolderItem[]>();
    for (const folder of folders) {
      const list = map.get(folder.parentPath) ?? [];
      list.push(folder);
      map.set(folder.parentPath, list);
    }
    return map;
  }, [folders]);

  const currentSubfolders = useMemo(
    () => folderChildrenMap.get(currentFolderPath) ?? [],
    [folderChildrenMap, currentFolderPath],
  );

  const visibleDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (q) {
        const nameMatch = (doc.fileName || `Document #${doc.docId}`).toLowerCase().includes(q);
        const partnerMatch = (doc.partnerName || "").toLowerCase().includes(q);
        const typeMatch = (doc.fileType || "").toLowerCase().includes(q);
        const folderMatch = (doc.folderPath || "Root").toLowerCase().includes(q);
        return nameMatch || partnerMatch || typeMatch || folderMatch;
      }
      return (doc.folderPath || "") === currentFolderPath;
    });
  }, [documents, currentFolderPath, searchQuery]);

  const rootDocCount = useMemo(
    () => documents.filter((d) => !d.folderPath).length,
    [documents],
  );

  const selectedDocs = useMemo(
    () => documents.filter((d) => selectedDocIds.includes(d.docId)),
    [documents, selectedDocIds],
  );

  const selectedDocsWithFiles = useMemo(
    () => selectedDocs.filter((d) => d.hasFile),
    [selectedDocs],
  );

  const activeFolderObj = useMemo(
    () => (currentFolderPath ? folders.find((f) => f.path === currentFolderPath) ?? null : null),
    [folders, currentFolderPath],
  );

  const allVisibleSelected =
    visibleDocuments.length > 0 && visibleDocuments.every((d) => selectedDocIds.includes(d.docId));

  function openFolder(folderPath: string) {
    setCurrentFolderPath(folderPath);
    setSelectedDocIds([]);
    setSearchQuery("");
    if (folderPath) {
      const segments = folderPath.split("/");
      const nextExpanded: Record<string, boolean> = { ...expandedFolders, "": true };
      let acc = "";
      for (const seg of segments) {
        acc = acc ? `${acc}/${seg}` : seg;
        nextExpanded[acc] = true;
      }
      setExpandedFolders(nextExpanded);
    }
  }

  function toggleExpandFolder(folderPath: string) {
    setExpandedFolders((prev) => ({
      ...prev,
      [folderPath]: !prev[folderPath],
    }));
  }

  function toggleSelectDoc(docId: number) {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    );
  }

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleDocuments.map((d) => d.docId));
      setSelectedDocIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set(selectedDocIds);
      for (const d of visibleDocuments) merged.add(d.docId);
      setSelectedDocIds(Array.from(merged));
    }
  }

  function syncExplorerUpdate(next: PropertyDocumentsExplorerResponse, notice?: string) {
    setExplorer(next);
    setError(null);
    if (notice) setStatusMessage(notice);
    const validIds = new Set(next.documents.map((d) => d.docId));
    setSelectedDocIds((prev) => prev.filter((id) => validIds.has(id)));
    if (currentFolderPath && !next.folders.some((f) => f.path === currentFolderPath)) {
      setCurrentFolderPath("");
    }
  }

  async function handleQuickUploadFiles(files: FileList | File[] | null, targetPath = currentFolderPath) {
    if (!propertyId || !files) return;
    const list = Array.from(files);
    if (list.length === 0) return;

    setBusyAction("upload");
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await uploadPropertyDocuments(propertyId, list, targetPath);
      syncExplorerUpdate(
        updated,
        `Uploaded ${list.length} ${list.length === 1 ? "document" : "documents"} to ${targetPath || "Root"}.`,
      );
      setStagedFiles([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload document(s).");
    } finally {
      setBusyAction(null);
    }
  }

  function addStagedFiles(files: FileList | File[] | null) {
    if (!files) return;
    const incoming = Array.from(files);
    if (incoming.length === 0) return;
    setStagedFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}:${f.size}`));
      const next = [...prev];
      for (const f of incoming) {
        if (!seen.has(`${f.name}:${f.size}`)) {
          next.push(f);
        }
      }
      return next.slice(0, 20);
    });
    setStatusMessage(null);
  }

  async function handleDownloadDocs(docs: PropertyDocumentItem[]) {
    if (!propertyId) return;
    const downloadable = docs.filter((d) => d.hasFile);
    if (downloadable.length === 0) return;
    for (let i = 0; i < downloadable.length; i += 1) {
      const doc = downloadable[i];
      const url = getPropertyDocumentUrl(propertyId, doc.docId, false);
      if (i === 0) {
        triggerFileDownload(url, doc.fileName);
      } else {
        setTimeout(() => triggerFileDownload(url, doc.fileName), i * 180);
      }
    }
  }

  async function handleToggleFlag(field: "isIssue" | "iaContract") {
    if (!propertyId || !explorer || busyAction) return;
    const nextFlags = {
      isIssue: field === "isIssue" ? !explorer.isIssue : explorer.isIssue,
      iaContract: field === "iaContract" ? !explorer.iaContract : explorer.iaContract,
    };
    setBusyAction("flags");
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await updatePropertyDocumentFlags(propertyId, nextFlags);
      syncExplorerUpdate(
        updated,
        field === "isIssue"
          ? `Property marked as ${nextFlags.isIssue ? "having an active issue" : "issue-free"}.`
          : `IA Contract status set to ${nextFlags.iaContract ? "Active" : "Not signed"}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update property document flag.");
    } finally {
      setBusyAction(null);
    }
  }

  function openEmailModalForDocs(docs: PropertyDocumentItem[]) {
    const attachable = docs.filter((d) => d.hasFile);
    if (attachable.length === 0) {
      setError("Only documents with stored files can be emailed.");
      return;
    }
    const refLabel = explorer?.propertyRef || propertyRef || "Property";
    setModalError(null);
    setModal({
      kind: "emailDocs",
      docs: attachable,
      to: "",
      cc: "",
      subject: `Property Documents — ${refLabel}`,
      message: `Please find attached ${attachable.length} document${attachable.length === 1 ? "" : "s"} for property ${refLabel}.`,
    });
  }

  async function handleModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!propertyId || !modal) return;
    setModalError(null);

    if (modal.kind === "createFolder") {
      const trimmed = modal.value.trim();
      if (!trimmed) {
        setModalError("Please enter a folder name.");
        return;
      }
      setBusyAction("modal");
      try {
        const updated = await createPropertyDocumentFolder(propertyId, modal.parentPath, trimmed);
        const createdPath = modal.parentPath ? `${modal.parentPath}/${trimmed}` : trimmed;
        syncExplorerUpdate(updated, `Folder "${trimmed}" created.`);
        setExpandedFolders((prev) => ({ ...prev, "": true, [modal.parentPath]: true, [createdPath]: true }));
        setModal(null);
      } catch (err) {
        setModalError(err instanceof Error ? err.message : "Failed to create folder.");
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (modal.kind === "renameFolder") {
      const trimmed = modal.value.trim();
      if (!trimmed) {
        setModalError("Please enter a new folder name.");
        return;
      }
      setBusyAction("modal");
      try {
        const updated = await renamePropertyDocumentFolder(propertyId, modal.folderPath, trimmed);
        const segments = modal.folderPath.split("/");
        const parentPath = segments.slice(0, -1).join("/");
        const renamedPath = parentPath ? `${parentPath}/${trimmed}` : trimmed;
        syncExplorerUpdate(updated, `Folder renamed to "${trimmed}".`);
        if (currentFolderPath === modal.folderPath) {
          setCurrentFolderPath(renamedPath);
        }
        setModal(null);
      } catch (err) {
        setModalError(err instanceof Error ? err.message : "Failed to rename folder.");
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (modal.kind === "renameDoc") {
      const trimmed = modal.value.trim();
      if (!trimmed) {
        setModalError("Please enter a filename.");
        return;
      }
      setBusyAction("modal");
      try {
        const updated = await renamePropertyDocument(propertyId, modal.doc.docId, trimmed);
        syncExplorerUpdate(updated, "Document renamed.");
        setModal(null);
      } catch (err) {
        setModalError(err instanceof Error ? err.message : "Failed to rename document.");
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (modal.kind === "moveDocs") {
      setBusyAction("modal");
      try {
        const updated = await movePropertyDocuments(propertyId, modal.docIds, modal.targetFolderPath);
        syncExplorerUpdate(
          updated,
          `Moved ${modal.docIds.length} ${modal.docIds.length === 1 ? "document" : "documents"} to ${
            modal.targetFolderPath || "Root"
          }.`,
        );
        setSelectedDocIds([]);
        setModal(null);
      } catch (err) {
        setModalError(err instanceof Error ? err.message : "Failed to move documents.");
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (modal.kind === "deleteDocs") {
      setBusyAction("modal");
      try {
        const updated = await deletePropertyDocumentsBulk(
          propertyId,
          modal.docs.map((d) => d.docId),
        );
        syncExplorerUpdate(
          updated,
          `Deleted ${modal.docs.length} ${modal.docs.length === 1 ? "document" : "documents"}.`,
        );
        setModal(null);
      } catch (err) {
        setModalError(err instanceof Error ? err.message : "Failed to delete documents.");
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (modal.kind === "deleteFolder") {
      setBusyAction("modal");
      try {
        const updated = await deletePropertyDocumentFolder(propertyId, modal.folder.path);
        syncExplorerUpdate(updated, `Deleted folder "${modal.folder.name}".`);
        setModal(null);
      } catch (err) {
        setModalError(err instanceof Error ? err.message : "Failed to delete folder.");
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (modal.kind === "emailDocs") {
      const toParsed = parseEmailList(modal.to);
      if (toParsed.valid.length === 0 || toParsed.invalid.length > 0) {
        setModalError(
          toParsed.invalid.length > 0
            ? `Invalid recipient email address: ${toParsed.invalid[0]}`
            : "Enter at least one valid recipient email address.",
        );
        return;
      }
      const ccParsed = modal.cc.trim() ? parseEmailList(modal.cc) : { valid: [], invalid: [] };
      if (ccParsed.invalid.length > 0) {
        setModalError(`Invalid CC email address: ${ccParsed.invalid[0]}`);
        return;
      }
      if (!modal.subject.trim()) {
        setModalError("Email subject is required.");
        return;
      }
      setBusyAction("modal");
      try {
        const result = await emailPropertyDocuments(propertyId, {
          to: toParsed.valid,
          cc: ccParsed.valid.length > 0 ? ccParsed.valid : undefined,
          subject: modal.subject.trim(),
          message: modal.message.trim(),
          docIds: modal.docs.map((d) => d.docId),
        });
        setStatusMessage(
          `Emailed ${result.attachmentCount} ${result.attachmentCount === 1 ? "document" : "documents"} to ${toParsed.valid.join(", ")}.`,
        );
        setModal(null);
      } catch (err) {
        setModalError(err instanceof Error ? err.message : "Failed to send documents email.");
      } finally {
        setBusyAction(null);
      }
    }
  }

  function renderFolderTree(parentPath: string, depth: number) {
    const children = folderChildrenMap.get(parentPath) ?? [];
    if (children.length === 0) return null;

    return (
      <div className="space-y-0.5">
        {children.map((folder) => {
          const grandChildren = folderChildrenMap.get(folder.path) ?? [];
          const hasChildren = grandChildren.length > 0;
          const isExpanded = Boolean(expandedFolders[folder.path]);
          const isActive = currentFolderPath === folder.path;

          return (
            <div key={folder.path}>
              <div
                className={cn(
                  "group flex items-center justify-between gap-1 rounded-lg py-1.5 pr-1.5 text-xs transition-colors",
                  isActive
                    ? "bg-brand-50 font-semibold text-brand-700"
                    : "text-fg hover:bg-surface-muted",
                )}
                style={{ paddingLeft: `${depth * 14 + 6}px` }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleExpandFolder(folder.path)}
                    aria-label={isExpanded ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
                    aria-expanded={hasChildren ? isExpanded : undefined}
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded text-fg-subtle hover:text-fg",
                      !hasChildren && "invisible pointer-events-none",
                    )}
                  >
                    <Icon name={isExpanded ? "chevronDown" : "chevronRight"} size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openFolder(folder.path)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    <Icon
                      name={isActive || isExpanded ? "folderOpen" : "folder"}
                      size={15}
                      className={cn(isActive ? "text-brand-600" : "text-fg-muted", "shrink-0")}
                    />
                    <span className="truncate">{folder.name}</span>
                  </button>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <span className="px-1 text-[11px] font-medium text-fg-subtle tabular-nums">
                    {folder.documentCount}
                  </span>
                  <button
                    type="button"
                    title="New subfolder"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalError(null);
                      setModal({ kind: "createFolder", parentPath: folder.path, value: "" });
                    }}
                    className="hidden size-5 items-center justify-center rounded text-fg-subtle hover:bg-surface hover:text-fg group-hover:inline-flex"
                  >
                    <Icon name="plus" size={12} />
                  </button>
                  <button
                    type="button"
                    title="Rename folder"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalError(null);
                      setModal({ kind: "renameFolder", folderPath: folder.path, value: folder.name });
                    }}
                    className="hidden size-5 items-center justify-center rounded text-fg-subtle hover:bg-surface hover:text-fg group-hover:inline-flex"
                  >
                    <Icon name="pencil" size={12} />
                  </button>
                  <button
                    type="button"
                    title="Delete folder"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalError(null);
                      setModal({ kind: "deleteFolder", folder });
                    }}
                    className="hidden size-5 items-center justify-center rounded text-fg-subtle hover:bg-danger-50 hover:text-danger-600 group-hover:inline-flex"
                  >
                    <Icon name="trash" size={12} />
                  </button>
                </div>
              </div>
              {hasChildren && isExpanded ? renderFolderTree(folder.path, depth + 1) : null}
            </div>
          );
        })}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Draft Mode (Before Property Is Saved)
  // ---------------------------------------------------------------------------
  if (!propertyId) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-semibold text-fg">Property Documents</h3>
            <Badge tone="neutral">{propertyRef ? `Ref: ${propertyRef}` : "Draft Property"}</Badge>
            <Badge tone="brand">
              {queuedDocuments.length} {queuedDocuments.length === 1 ? "queued file" : "queued files"}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={draftInputRef}
              type="file"
              multiple
              accept={ACCEPTED_DOCUMENT_TYPES}
              className="hidden"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                if (picked.length > 0) {
                  onChangeQueuedDocuments([...queuedDocuments, ...picked].slice(0, 20));
                }
                e.target.value = "";
              }}
            />
            <Button type="button" size="sm" onClick={() => draftInputRef.current?.click()}>
              Upload Document
            </Button>
          </div>
        </div>

        <Alert tone="info">
          Queued files will be uploaded automatically as soon as this property is saved. Folder organization, move, rename, email, Issues, and IA Contract controls become available once the property record exists.
        </Alert>

        {queuedDocuments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted/30 p-8 text-center text-sm text-fg-muted">
            No documents queued yet. Click <span className="font-semibold text-fg">Upload Document</span> to attach files before saving.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[460px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-muted/40 font-semibold text-fg-muted">
                  <th className="px-4 py-2.5">File</th>
                  <th className="px-3 py-2.5">Size</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {queuedDocuments.map((file, idx) => (
                  <tr key={`${file.name}-${idx}`}>
                    <td className="px-4 py-2.5 font-medium text-fg">{file.name}</td>
                    <td className="px-3 py-2.5 text-fg-muted">{formatBytes(file.size)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onChangeQueuedDocuments(queuedDocuments.filter((_, i) => i !== idx))}
                        className="font-semibold text-danger-600 hover:underline"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  const displayRef = explorer?.propertyRef || propertyRef || "Property";
  const singleSelectedWithFile =
    selectedDocs.length === 1 && selectedDocs[0]?.hasFile ? selectedDocs[0] : null;
  const breadcrumbs = currentFolderPath ? currentFolderPath.split("/") : [];

  return (
    <div className="space-y-4">
      {/* Hidden File Inputs */}
      <input
        ref={quickUploadInputRef}
        type="file"
        multiple
        accept={ACCEPTED_DOCUMENT_TYPES}
        className="hidden"
        onChange={(e) => {
          void handleQuickUploadFiles(e.target.files, currentFolderPath);
          e.target.value = "";
        }}
      />
      <input
        ref={stageFilesInputRef}
        type="file"
        multiple
        accept={ACCEPTED_DOCUMENT_TYPES}
        className="hidden"
        onChange={(e) => {
          addStagedFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-base font-semibold text-fg">Property Documents</h3>
          <Badge tone="neutral">Ref: {displayRef}</Badge>
          <Badge tone="brand">
            {documents.length} {documents.length === 1 ? "document" : "documents"}
          </Badge>
          {folders.length > 0 ? (
            <Badge tone="neutral">
              {folders.length} {folders.length === 1 ? "folder" : "folders"}
            </Badge>
          ) : null}
        </div>
        <Button
          type="button"
          size="sm"
          disabled={Boolean(busyAction)}
          isLoading={busyAction === "upload"}
          onClick={() => quickUploadInputRef.current?.click()}
        >
          Upload Document
        </Button>
      </div>

      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/35 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={Boolean(busyAction)}
            onClick={() => {
              setModalError(null);
              setModal({ kind: "createFolder", parentPath: currentFolderPath, value: "" });
            }}
          >
            New Folder
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={Boolean(busyAction)}
            onClick={() => stageFilesInputRef.current?.click()}
          >
            Choose Files{stagedFiles.length > 0 ? ` (${stagedFiles.length})` : ""}
          </Button>
          {stagedFiles.length > 0 ? (
            <Button
              type="button"
              size="sm"
              disabled={Boolean(busyAction)}
              isLoading={busyAction === "upload"}
              onClick={() => void handleQuickUploadFiles(stagedFiles, currentFolderPath)}
            >
              Upload ({stagedFiles.length})
            </Button>
          ) : null}

          <span className="mx-1 hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={Boolean(busyAction) || (!singleSelectedWithFile && !(selectedDocs.length === 0 && activeFolderObj))}
            onClick={() => {
              setModalError(null);
              if (singleSelectedWithFile) {
                setModal({
                  kind: "renameDoc",
                  doc: singleSelectedWithFile,
                  value: singleSelectedWithFile.fileName || "",
                });
              } else if (activeFolderObj) {
                setModal({
                  kind: "renameFolder",
                  folderPath: activeFolderObj.path,
                  value: activeFolderObj.name,
                });
              }
            }}
          >
            Rename
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={Boolean(busyAction) || selectedDocsWithFiles.length === 0}
            onClick={() => {
              setModalError(null);
              setModal({
                kind: "moveDocs",
                docIds: selectedDocsWithFiles.map((d) => d.docId),
                targetFolderPath: currentFolderPath,
              });
            }}
          >
            Move
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={Boolean(busyAction) || selectedDocsWithFiles.length === 0}
            onClick={() => void handleDownloadDocs(selectedDocsWithFiles)}
          >
            Download
          </Button>
          {explorer?.emailConfigured ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={Boolean(busyAction) || selectedDocsWithFiles.length === 0}
              onClick={() => openEmailModalForDocs(selectedDocsWithFiles)}
            >
              Email
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={Boolean(busyAction) || (selectedDocs.length === 0 && !activeFolderObj)}
            className={cn(
              (selectedDocs.length > 0 || activeFolderObj) &&
                "text-danger-600 hover:border-danger-300 hover:bg-danger-50",
            )}
            onClick={() => {
              setModalError(null);
              if (selectedDocs.length > 0) {
                setModal({ kind: "deleteDocs", docs: selectedDocs });
              } else if (activeFolderObj) {
                setModal({ kind: "deleteFolder", folder: activeFolderObj });
              }
            }}
          >
            Delete
          </Button>
        </div>

        {/* Verified DB Flags: Issues & IA Contract via USP_Property_Update_IsIssue */}
        {explorer ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              role="switch"
              aria-checked={explorer.isIssue}
              disabled={Boolean(busyAction)}
              onClick={() => void handleToggleFlag("isIssue")}
              className={cn(
                "inline-flex h-8 items-center rounded-lg border px-3 text-xs font-semibold transition-colors disabled:opacity-60",
                explorer.isIssue
                  ? "border-danger-300 bg-danger-50 text-danger-700"
                  : "border-border-strong bg-surface text-fg-muted hover:bg-surface-muted hover:text-fg",
              )}
            >
              Issues: {explorer.isIssue ? "Yes" : "No"}
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={explorer.iaContract}
              disabled={Boolean(busyAction)}
              onClick={() => void handleToggleFlag("iaContract")}
              className={cn(
                "inline-flex h-8 items-center rounded-lg border px-3 text-xs font-semibold transition-colors disabled:opacity-60",
                explorer.iaContract
                  ? "border-success-300 bg-success-50 text-success-700"
                  : "border-border-strong bg-surface text-fg-muted hover:bg-surface-muted hover:text-fg",
              )}
            >
              IA Contract: {explorer.iaContract ? "Active" : "None"}
            </button>
          </div>
        ) : null}
      </div>

      {/* Staged Files Strip */}
      {stagedFiles.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50/60 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-brand-800">
              Ready to upload into {currentFolderPath || "Root"}:
            </span>
            {stagedFiles.map((file, idx) => (
              <span
                key={`${file.name}-${idx}`}
                className="inline-flex items-center gap-1 rounded-md border border-brand-200 bg-surface px-2 py-0.5 font-medium text-fg"
              >
                <span className="max-w-[160px] truncate">{file.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => setStagedFiles((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-fg-subtle hover:text-danger-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={Boolean(busyAction)}
              onClick={() => setStagedFiles([])}
            >
              Clear
            </Button>
            <Button
              type="button"
              size="sm"
              isLoading={busyAction === "upload"}
              onClick={() => void handleQuickUploadFiles(stagedFiles, currentFolderPath)}
            >
              Upload
            </Button>
          </div>
        </div>
      ) : null}

      {error ? <Alert tone="error">{error}</Alert> : null}
      {statusMessage ? <Alert tone="info">{statusMessage}</Alert> : null}

      {loading ? (
        <GlobalLoader variant="content" label="Loading documents" />
      ) : (
        <div
          className={cn(
            "grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]",
            isDraggingOver && "rounded-xl ring-2 ring-brand-500 ring-offset-2",
          )}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setIsDraggingOver(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
            if (e.dataTransfer.files?.length) {
              void handleQuickUploadFiles(e.dataTransfer.files, currentFolderPath);
            }
          }}
        >
          {/* Left Folder Tree */}
          <aside className="rounded-xl border border-border bg-surface p-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[11px] font-semibold tracking-wider text-fg-subtle uppercase">
                Folders
              </span>
              <button
                type="button"
                title="Create folder inside Root"
                onClick={() => {
                  setModalError(null);
                  setModal({ kind: "createFolder", parentPath: "", value: "" });
                }}
                className="rounded p-1 text-fg-muted hover:bg-surface-muted hover:text-fg"
              >
                <Icon name="plus" size={14} />
              </button>
            </div>

            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => openFolder("")}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors",
                  currentFolderPath === ""
                    ? "bg-brand-50 font-semibold text-brand-700"
                    : "text-fg hover:bg-surface-muted",
                )}
              >
                <span className="flex items-center gap-2 truncate">
                  <Icon
                    name="folderOpen"
                    size={15}
                    className={currentFolderPath === "" ? "text-brand-600" : "text-fg-muted"}
                  />
                  <span>All Root Documents</span>
                </span>
                <span className="text-[11px] font-medium text-fg-subtle tabular-nums">{rootDocCount}</span>
              </button>

              {folders.length === 0 ? (
                <p className="px-2 py-3 text-xs text-fg-subtle">
                  No subfolders yet. Use New Folder to organize documents.
                </p>
              ) : (
                renderFolderTree("", 0)
              )}
            </div>
          </aside>

          {/* Right Document Explorer Panel */}
          <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-surface">
            {/* Breadcrumb + Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted/30 px-4 py-2.5">
              <nav aria-label="Folder breadcrumbs" className="flex flex-wrap items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => openFolder("")}
                  className={cn(
                    "font-medium transition-colors",
                    currentFolderPath === "" ? "text-fg font-semibold" : "text-fg-muted hover:text-brand-700",
                  )}
                >
                  Root
                </button>
                {breadcrumbs.map((segment, idx) => {
                  const targetPath = breadcrumbs.slice(0, idx + 1).join("/");
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <span key={targetPath} className="inline-flex items-center gap-1">
                      <Icon name="chevronRight" size={12} className="text-fg-subtle" />
                      <button
                        type="button"
                        onClick={() => openFolder(targetPath)}
                        className={cn(
                          "transition-colors",
                          isLast ? "font-semibold text-fg" : "font-medium text-fg-muted hover:text-brand-700",
                        )}
                      >
                        {segment}
                      </button>
                    </span>
                  );
                })}
                {selectedDocIds.length > 0 ? (
                  <Badge tone="brand" className="ml-2">
                    {selectedDocIds.length} selected
                  </Badge>
                ) : null}
              </nav>

              <div className="relative w-full sm:w-56">
                <Icon
                  name="search"
                  size={14}
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-fg-subtle"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search all documents..."
                  className="h-8 w-full rounded-lg border border-border-strong bg-surface pr-2.5 pl-8 text-xs text-fg placeholder:text-fg-subtle focus:border-brand-600 focus:outline-none"
                />
              </div>
            </div>

            {isDraggingOver ? (
              <div className="border-b border-brand-200 bg-brand-50 px-4 py-3 text-center text-xs font-semibold text-brand-700">
                Drop files anywhere here to upload directly into {currentFolderPath || "Root"}
              </div>
            ) : null}

            {/* Explorer Table */}
            {currentSubfolders.length === 0 && visibleDocuments.length === 0 && !searchQuery ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <Icon name="folderOpen" size={28} className="text-fg-subtle" />
                <p className="text-sm font-medium text-fg">
                  {currentFolderPath ? `Folder "${currentFolderPath}" is empty` : "No documents stored for this property yet"}
                </p>
                <p className="max-w-md text-xs text-fg-muted">
                  Drag and drop files here, or click Upload Document / New Folder to start organizing documents for {displayRef}.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface-muted/40 font-semibold text-fg-muted">
                      <th className="w-10 px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          aria-label="Select all visible documents"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAllVisible}
                          disabled={visibleDocuments.length === 0}
                          className="size-3.5 rounded border-border-strong accent-brand-600"
                        />
                      </th>
                      <th className="px-3 py-2.5">Name</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Size</th>
                      <th className="px-3 py-2.5">Uploaded</th>
                      <th className="px-3 py-2.5">Partner</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {/* Subfolder rows when not searching */}
                    {!searchQuery
                      ? currentSubfolders.map((sub) => (
                          <tr
                            key={sub.path}
                            onDoubleClick={() => openFolder(sub.path)}
                            className="cursor-pointer transition-colors hover:bg-surface-muted/35"
                          >
                            <td className="px-3 py-2.5 text-center text-fg-subtle">—</td>
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => openFolder(sub.path)}
                                className="flex items-center gap-2 font-semibold text-fg hover:text-brand-700"
                              >
                                <Icon name="folder" size={16} className="shrink-0 text-brand-600" />
                                <span>{sub.name}</span>
                              </button>
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge tone="neutral">FOLDER</Badge>
                            </td>
                            <td className="px-3 py-2.5 text-fg-muted">
                              {sub.documentCount} {sub.documentCount === 1 ? "file" : "files"}
                            </td>
                            <td className="px-3 py-2.5 text-fg-muted">—</td>
                            <td className="px-3 py-2.5 text-fg-muted">—</td>
                            <td className="px-4 py-2.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openFolder(sub.path)}
                                  className="font-semibold text-brand-700 hover:underline"
                                >
                                  Open
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModalError(null);
                                    setModal({ kind: "renameFolder", folderPath: sub.path, value: sub.name });
                                  }}
                                  className="font-medium text-fg-muted hover:text-fg"
                                >
                                  Rename
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModalError(null);
                                    setModal({ kind: "deleteFolder", folder: sub });
                                  }}
                                  className="font-medium text-danger-600 hover:underline"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      : null}

                    {/* Document rows */}
                    {visibleDocuments.map((doc) => {
                      const isSelected = selectedDocIds.includes(doc.docId);
                      const visual = getFileVisuals(doc.fileType);
                      const canPreview = doc.hasFile && isPreviewable(doc.fileType);
                      const menuOpen = rowMenuDocId === doc.docId;

                      return (
                        <tr
                          key={doc.docId}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            setRowMenuDocId(null);
                            setContextMenu({
                              doc,
                              x: Math.min(e.clientX, window.innerWidth - 200),
                              y: Math.min(e.clientY, window.innerHeight - 260),
                            });
                          }}
                          className={cn(
                            "transition-colors hover:bg-surface-muted/35",
                            isSelected && "bg-brand-50/45",
                          )}
                        >
                          <td className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              aria-label={`Select ${doc.fileName || `Document ${doc.docId}`}`}
                              checked={isSelected}
                              onChange={() => toggleSelectDoc(doc.docId)}
                              className="size-3.5 rounded border-border-strong accent-brand-600"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={cn(
                                  "flex size-7 shrink-0 items-center justify-center rounded-md",
                                  visual.badgeClass,
                                )}
                              >
                                <Icon name={visual.icon} size={14} />
                              </span>
                              <div className="min-w-0">
                                {doc.hasFile ? (
                                  <a
                                    href={getPropertyDocumentUrl(propertyId, doc.docId, canPreview)}
                                    target={canPreview ? "_blank" : undefined}
                                    rel={canPreview ? "noopener noreferrer" : undefined}
                                    download={canPreview ? undefined : doc.fileName || undefined}
                                    className="block max-w-[260px] truncate font-medium text-fg hover:text-brand-700 hover:underline"
                                    title={doc.fileName || undefined}
                                  >
                                    {doc.fileName || `Document #${doc.docId}`}
                                  </a>
                                ) : (
                                  <span className="block font-medium text-fg">
                                    Document Record #{doc.docId}
                                  </span>
                                )}
                                {searchQuery && doc.folderPath ? (
                                  <span className="block text-[11px] text-fg-subtle">
                                    Folder: {doc.folderPath}
                                  </span>
                                ) : null}
                                {!doc.hasFile ? (
                                  <span className="block text-[11px] text-warning-700">
                                    Database record only (no local file stored)
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={cn(
                                "inline-flex rounded px-1.5 py-0.5 text-[11px] font-semibold",
                                visual.badgeClass,
                              )}
                            >
                              {doc.fileType || "RECORD"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-fg-muted">{formatBytes(doc.sizeBytes)}</td>
                          <td className="px-3 py-2.5 text-fg-muted">{formatDate(doc.uploadedAt)}</td>
                          <td className="px-3 py-2.5 text-fg-muted">{doc.partnerName || "—"}</td>
                          <td className="relative px-4 py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {doc.hasFile ? (
                                <a
                                  href={getPropertyDocumentUrl(propertyId, doc.docId, false)}
                                  download={doc.fileName || undefined}
                                  title="Download"
                                  className="inline-flex size-7 items-center justify-center rounded-md border border-border-strong bg-surface text-fg hover:border-brand-400 hover:text-brand-700"
                                >
                                  <Icon name="download" size={14} />
                                </a>
                              ) : null}
                              <button
                                type="button"
                                aria-label={`More actions for ${doc.fileName || `Document #${doc.docId}`}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setContextMenu(null);
                                  setRowMenuDocId(menuOpen ? null : doc.docId);
                                }}
                                className="inline-flex size-7 items-center justify-center rounded-md border border-border-strong bg-surface text-fg hover:bg-surface-muted"
                              >
                                <Icon name="moreVertical" size={14} />
                              </button>
                            </div>

                            {menuOpen ? (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-4 z-30 mt-1 w-44 rounded-xl border border-border bg-surface py-1 text-left shadow-lg"
                              >
                                {doc.hasFile && canPreview ? (
                                  <a
                                    href={getPropertyDocumentUrl(propertyId, doc.docId, true)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block px-3 py-1.5 text-xs font-medium text-fg hover:bg-surface-muted"
                                    onClick={() => setRowMenuDocId(null)}
                                  >
                                    Preview
                                  </a>
                                ) : null}
                                {doc.hasFile ? (
                                  <a
                                    href={getPropertyDocumentUrl(propertyId, doc.docId, false)}
                                    download={doc.fileName || undefined}
                                    className="block px-3 py-1.5 text-xs font-medium text-fg hover:bg-surface-muted"
                                    onClick={() => setRowMenuDocId(null)}
                                  >
                                    Download
                                  </a>
                                ) : null}
                                {doc.hasFile ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRowMenuDocId(null);
                                      setModalError(null);
                                      setModal({ kind: "renameDoc", doc, value: doc.fileName || "" });
                                    }}
                                    className="block w-full px-3 py-1.5 text-left text-xs font-medium text-fg hover:bg-surface-muted"
                                  >
                                    Rename
                                  </button>
                                ) : null}
                                {doc.hasFile ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRowMenuDocId(null);
                                      setModalError(null);
                                      setModal({
                                        kind: "moveDocs",
                                        docIds: [doc.docId],
                                        targetFolderPath: doc.folderPath || "",
                                      });
                                    }}
                                    className="block w-full px-3 py-1.5 text-left text-xs font-medium text-fg hover:bg-surface-muted"
                                  >
                                    Move to Folder
                                  </button>
                                ) : null}
                                {doc.hasFile && explorer?.emailConfigured ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRowMenuDocId(null);
                                      openEmailModalForDocs([doc]);
                                    }}
                                    className="block w-full px-3 py-1.5 text-left text-xs font-medium text-fg hover:bg-surface-muted"
                                  >
                                    Email Document
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRowMenuDocId(null);
                                    setModalError(null);
                                    setModal({ kind: "deleteDocs", docs: [doc] });
                                  }}
                                  className="block w-full px-3 py-1.5 text-left text-xs font-medium text-danger-600 hover:bg-danger-50"
                                >
                                  Delete
                                </button>
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}

                    {searchQuery && visibleDocuments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-xs text-fg-muted">
                          No documents matched &ldquo;{searchQuery}&rdquo;.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu ? (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-44 rounded-xl border border-border bg-surface py-1 text-left shadow-xl"
        >
          {contextMenu.doc.hasFile && isPreviewable(contextMenu.doc.fileType) ? (
            <a
              href={getPropertyDocumentUrl(propertyId, contextMenu.doc.docId, true)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setContextMenu(null)}
              className="block px-3 py-1.5 text-xs font-medium text-fg hover:bg-surface-muted"
            >
              Preview
            </a>
          ) : null}
          {contextMenu.doc.hasFile ? (
            <a
              href={getPropertyDocumentUrl(propertyId, contextMenu.doc.docId, false)}
              download={contextMenu.doc.fileName || undefined}
              onClick={() => setContextMenu(null)}
              className="block px-3 py-1.5 text-xs font-medium text-fg hover:bg-surface-muted"
            >
              Download
            </a>
          ) : null}
          {contextMenu.doc.hasFile ? (
            <button
              type="button"
              onClick={() => {
                const targetDoc = contextMenu.doc;
                setContextMenu(null);
                setModalError(null);
                setModal({ kind: "renameDoc", doc: targetDoc, value: targetDoc.fileName || "" });
              }}
              className="block w-full px-3 py-1.5 text-left text-xs font-medium text-fg hover:bg-surface-muted"
            >
              Rename
            </button>
          ) : null}
          {contextMenu.doc.hasFile ? (
            <button
              type="button"
              onClick={() => {
                const targetDoc = contextMenu.doc;
                setContextMenu(null);
                setModalError(null);
                setModal({
                  kind: "moveDocs",
                  docIds: [targetDoc.docId],
                  targetFolderPath: targetDoc.folderPath || "",
                });
              }}
              className="block w-full px-3 py-1.5 text-left text-xs font-medium text-fg hover:bg-surface-muted"
            >
              Move to Folder
            </button>
          ) : null}
          {contextMenu.doc.hasFile && explorer?.emailConfigured ? (
            <button
              type="button"
              onClick={() => {
                const targetDoc = contextMenu.doc;
                setContextMenu(null);
                openEmailModalForDocs([targetDoc]);
              }}
              className="block w-full px-3 py-1.5 text-left text-xs font-medium text-fg hover:bg-surface-muted"
            >
              Email Document
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              const targetDoc = contextMenu.doc;
              setContextMenu(null);
              setModalError(null);
              setModal({ kind: "deleteDocs", docs: [targetDoc] });
            }}
            className="block w-full px-3 py-1.5 text-left text-xs font-medium text-danger-600 hover:bg-danger-50"
          >
            Delete
          </button>
        </div>
      ) : null}

      {/* Operation Modals */}
      {modal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => {
            if (!busyAction) {
              setModal(null);
              setModalError(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-2xl"
          >
            <form onSubmit={(e) => void handleModalSubmit(e)} className="space-y-4">
              {modal.kind === "createFolder" ? (
                <>
                  <div>
                    <h4 className="text-base font-semibold text-fg">Create Folder</h4>
                    <p className="mt-1 text-xs text-fg-muted">
                      Location: <span className="font-semibold text-fg">{modal.parentPath || "Root"}</span>
                    </p>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-fg">Folder Name</label>
                    <input
                      type="text"
                      autoFocus
                      maxLength={80}
                      value={modal.value}
                      onChange={(e) => setModal({ ...modal, value: e.target.value })}
                      placeholder="e.g. Contracts, Deeds, Energy Certificates"
                      className="h-9 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg focus:border-brand-600 focus:outline-none"
                    />
                  </div>
                </>
              ) : null}

              {modal.kind === "renameFolder" ? (
                <>
                  <div>
                    <h4 className="text-base font-semibold text-fg">Rename Folder</h4>
                    <p className="mt-1 text-xs text-fg-muted">
                      Folder path: <span className="font-semibold text-fg">{modal.folderPath}</span>
                    </p>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-fg">New Folder Name</label>
                    <input
                      type="text"
                      autoFocus
                      maxLength={80}
                      value={modal.value}
                      onChange={(e) => setModal({ ...modal, value: e.target.value })}
                      className="h-9 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg focus:border-brand-600 focus:outline-none"
                    />
                  </div>
                </>
              ) : null}

              {modal.kind === "renameDoc" ? (
                <>
                  <div>
                    <h4 className="text-base font-semibold text-fg">Rename Document</h4>
                    <p className="mt-1 text-xs text-fg-muted">
                      Current filename: <span className="font-semibold text-fg">{modal.doc.fileName}</span>
                    </p>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-fg">New Filename</label>
                    <input
                      type="text"
                      autoFocus
                      maxLength={120}
                      value={modal.value}
                      onChange={(e) => setModal({ ...modal, value: e.target.value })}
                      className="h-9 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg focus:border-brand-600 focus:outline-none"
                    />
                  </div>
                </>
              ) : null}

              {modal.kind === "moveDocs" ? (
                <>
                  <div>
                    <h4 className="text-base font-semibold text-fg">
                      Move {modal.docIds.length} {modal.docIds.length === 1 ? "Document" : "Documents"}
                    </h4>
                    <p className="mt-1 text-xs text-fg-muted">
                      Choose the destination folder inside property {displayRef}.
                    </p>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-fg">Destination Folder</label>
                    <select
                      value={modal.targetFolderPath}
                      onChange={(e) => setModal({ ...modal, targetFolderPath: e.target.value })}
                      className="h-9 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg focus:border-brand-600 focus:outline-none"
                    >
                      <option value="">Root Documents</option>
                      {folders.map((folder) => (
                        <option key={folder.path} value={folder.path}>
                          {folder.path}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : null}

              {modal.kind === "deleteDocs" ? (
                <div>
                  <h4 className="text-base font-semibold text-fg">
                    Delete {modal.docs.length} {modal.docs.length === 1 ? "Document" : "Documents"}?
                  </h4>
                  <p className="mt-1.5 text-xs text-fg-muted">
                    This permanently removes the selected {modal.docs.length === 1 ? "document" : "documents"} from property storage and the database.
                  </p>
                </div>
              ) : null}

              {modal.kind === "deleteFolder" ? (
                <div>
                  <h4 className="text-base font-semibold text-fg">Delete Folder &ldquo;{modal.folder.name}&rdquo;?</h4>
                  <p className="mt-1.5 text-xs text-fg-muted">
                    This permanently removes this folder, any nested subfolders, and any documents stored inside it.
                  </p>
                </div>
              ) : null}

              {modal.kind === "emailDocs" ? (
                <>
                  <div>
                    <h4 className="text-base font-semibold text-fg">Email Property Documents</h4>
                    <p className="mt-1 text-xs text-fg-muted">
                      Attaching {modal.docs.length} {modal.docs.length === 1 ? "file" : "files"}:{" "}
                      {modal.docs.map((d) => d.fileName || `#${d.docId}`).join(", ")}
                    </p>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-fg">To *</label>
                      <input
                        type="text"
                        autoFocus
                        value={modal.to}
                        onChange={(e) => setModal({ ...modal, to: e.target.value })}
                        placeholder="recipient@example.com (comma-separated)"
                        className="h-9 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg focus:border-brand-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-fg">CC (optional)</label>
                      <input
                        type="text"
                        value={modal.cc}
                        onChange={(e) => setModal({ ...modal, cc: e.target.value })}
                        placeholder="cc@example.com"
                        className="h-9 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg focus:border-brand-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-fg">Subject *</label>
                      <input
                        type="text"
                        value={modal.subject}
                        onChange={(e) => setModal({ ...modal, subject: e.target.value })}
                        className="h-9 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg focus:border-brand-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-fg">Message</label>
                      <textarea
                        rows={3}
                        value={modal.message}
                        onChange={(e) => setModal({ ...modal, message: e.target.value })}
                        className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-fg focus:border-brand-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              ) : null}

              {modalError ? <Alert tone="error">{modalError}</Alert> : null}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busyAction === "modal"}
                  onClick={() => {
                    setModal(null);
                    setModalError(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant={modal.kind === "deleteDocs" || modal.kind === "deleteFolder" ? "danger" : "primary"}
                  isLoading={busyAction === "modal"}
                >
                  {modal.kind === "createFolder"
                    ? "Create Folder"
                    : modal.kind === "renameFolder" || modal.kind === "renameDoc"
                      ? "Save Name"
                      : modal.kind === "moveDocs"
                        ? "Move Here"
                        : modal.kind === "emailDocs"
                          ? "Send Email"
                          : "Delete"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
