"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClassName } from "@/components/ui/Button";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ToastViewport, type ToastItem, type ToastTone } from "@/components/ui/Toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { cn } from "@/lib/cn";
import {
  fetchPropertyById,
  fetchPropertyLookups,
  getCachedPropertyLookups,
  getCachedVendors,
  previewNextPropertyRef,
  saveProperty,
  searchVendors,
  uploadPropertyDocument,
  uploadPropertyImages,
} from "@/services/propertyForm.service";
import type {
  DocumentExtractionResponse,
  NamedLookup,
  PropertyFormState,
  PropertyLookups,
} from "@/types/propertyForm";
import {
  buildSavePayload,
  createInitialPropertyState,
  planExtractionApplication,
  validatePropertyState,
  type GeneralStringKey,
} from "./applyExtraction";
import { clearPendingExtraction, loadPendingExtraction } from "./extractionDraftStorage";
import { PropertyDescriptionsTab } from "./PropertyDescriptionsTab";
import { PropertyDocumentUploadModal } from "./PropertyDocumentUploadModal";
import { PropertyDocumentsTab } from "./PropertyDocumentsTab";
import { PropertyFeaturesTab } from "./PropertyFeaturesTab";
import { PropertyGeneralTab } from "./PropertyGeneralTab";
import { PropertyHistoryTab } from "./PropertyHistoryTab";
import { PropertyImagesTab } from "./PropertyImagesTab";
import { PropertyRatingTab } from "./PropertyRatingTab";

type ActiveTab = "general" | "descriptions" | "features" | "images" | "documents" | "history" | "rating";

interface AiReviewSummary {
  fileName: string;
  populatedCount: number;
  missingOrUncertainCount: number;
  conflictsCount: number;
  warningsCount: number;
}

const TABS: Array<{ id: ActiveTab; label: string; icon: IconName }> = [
  { id: "general", label: "General", icon: "home" },
  { id: "descriptions", label: "Descriptions", icon: "fileText" },
  { id: "features", label: "Features", icon: "grid" },
  { id: "images", label: "Images", icon: "image" },
  { id: "documents", label: "Documents", icon: "paperclip" },
  { id: "history", label: "History", icon: "clock" },
  { id: "rating", label: "Rating", icon: "star" },
];

export function AddEditPropertyModule() {
  const router = useRouter();
  const user = useCurrentUser();
  const searchParams = useSearchParams();
  const editIdParam = searchParams.get("id");
  const sourceParam = searchParams.get("source");
  const appliedUploadRef = useRef(false);

  const [lookups, setLookups] = useState<PropertyLookups | null>(() => getCachedPropertyLookups());
  const [vendors, setVendors] = useState<NamedLookup[]>(() => getCachedVendors() ?? []);
  const targetLoadKey = `${editIdParam ?? ""}|${sourceParam ?? ""}`;
  const [prevLoadKey, setPrevLoadKey] = useState(targetLoadKey);
  const [loadedKey, setLoadedKey] = useState<string | null>(() =>
    !editIdParam && sourceParam !== "upload" && getCachedPropertyLookups() && getCachedVendors()
      ? targetLoadKey
      : null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formState, setFormState] = useState<PropertyFormState>(() =>
    createInitialPropertyState(user?.selectedPartnerId, user?.mainContactId),
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("general");
  const [unlockedStepIndex, setUnlockedStepIndex] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<ActiveTab[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);
  const toastTimersRef = useRef<Map<number, number>>(new Map());
  const dirtyFieldsRef = useRef<Set<string>>(new Set());

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (tone: ToastTone, title: string, message?: string) => {
      const id = ++toastIdRef.current;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, message }]);
      const timer = window.setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
      toastTimersRef.current.set(id, timer);
    },
    [],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const [aiReview, setAiReview] = useState<AiReviewSummary | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const [queuedImages, setQueuedImages] = useState<File[]>([]);
  const [queuedDocuments, setQueuedDocuments] = useState<File[]>([]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<{
    propertyId: number;
    propertyRef: string;
    mode: "created" | "updated";
    extraNote?: string;
  } | null>(null);
  const [refPreviewState, setRefPreviewState] = useState<{ typeId: number; ref: string | null }>({ typeId: 0, ref: null });

  const defaultPartnerIdRef = useRef<number | undefined>(user?.selectedPartnerId ?? undefined);
  const defaultMainContactIdRef = useRef<number | undefined>(user?.mainContactId ?? undefined);
  useEffect(() => {
    defaultPartnerIdRef.current = user?.selectedPartnerId ?? undefined;
    defaultMainContactIdRef.current = user?.mainContactId ?? undefined;
  }, [user]);

  const handleLeaveToListing = useCallback(() => {
    clearPendingExtraction();
    if (!editIdParam) {
      dirtyFieldsRef.current.clear();
      appliedUploadRef.current = false;
      setFormState(createInitialPropertyState(defaultPartnerIdRef.current, defaultMainContactIdRef.current));
      setActiveTab("general");
      setUnlockedStepIndex(0);
      setCompletedSteps([]);
      setAiReview(null);
      setQueuedImages([]);
      setQueuedDocuments([]);
      setErrors({});
      setSaveError(null);
      setSaveSuccess(null);
      setRedirecting(false);
      setRefPreviewState({ typeId: 0, ref: null });
    }
  }, [editIdParam]);

  useEffect(() => {
    if (!redirecting) return;
    const timer = window.setTimeout(() => {
      handleLeaveToListing();
      router.push("/properties");
    }, 800);
    return () => window.clearTimeout(timer);
  }, [redirecting, router, handleLeaveToListing]);

  const [syncedUserKey, setSyncedUserKey] = useState("");
  const currentUserKey = user && !editIdParam ? `${user.selectedPartnerId ?? ""}:${user.mainContactId ?? ""}` : "";
  if (currentUserKey && syncedUserKey !== currentUserKey && user) {
    setSyncedUserKey(currentUserKey);
    setFormState((prev) => ({
      ...prev,
      partnerId: prev.partnerId || (user.selectedPartnerId ? String(user.selectedPartnerId) : ""),
      listedByContactId: prev.listedByContactId || (user.mainContactId ? String(user.mainContactId) : ""),
    }));
  }

  if (prevLoadKey !== targetLoadKey) {
    setPrevLoadKey(targetLoadKey);
    setLoadedKey(null);
    setActiveTab("general");
    setUnlockedStepIndex(editIdParam ? TABS.length - 1 : 0);
    setCompletedSteps([]);
    setAiReview(null);
    setSaveSuccess(null);
    setSaveError(null);
    setErrors({});
    setRedirecting(false);
  }

  const loading = loadedKey !== targetLoadKey && !loadError;

  const applyExtractionToForm = useCallback(
    (extractionResp: DocumentExtractionResponse, activeLookups: PropertyLookups, baseState: PropertyFormState) => {
      const plan = planExtractionApplication({
        extraction: extractionResp.extraction,
        currentState: baseState,
        dirtyFields: dirtyFieldsRef.current,
        lookups: activeLookups,
      });

      const populatedCount =
        Object.keys(plan.appliedAiFields).length +
        Object.values(plan.appliedDescLangs).filter((d) => d.short || d.main).length +
        Object.keys(plan.appliedFeatureIds).length;

      setFormState(plan.nextState);
      setErrors({});
      setAiReview({
        fileName: extractionResp.meta.fileName,
        populatedCount,
        missingOrUncertainCount: extractionResp.summary.missingOrUncertainCount,
        conflictsCount: extractionResp.extraction.conflicts.length,
        warningsCount: extractionResp.extraction.warnings.length,
      });
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const editId = editIdParam ? Number(editIdParam) : null;
    if (sourceParam !== "upload") {
      appliedUploadRef.current = false;
    }

    Promise.all([
      fetchPropertyLookups(),
      searchVendors(""),
      editId && Number.isInteger(editId) && editId > 0 ? fetchPropertyById(editId) : Promise.resolve(null),
    ])
      .then(([loadedLookups, loadedVendors, loadedProp]) => {
        if (!active) return;
        setLookups(loadedLookups);
        setVendors(loadedVendors);
        setLoadError(null);

        dirtyFieldsRef.current.clear();
        setQueuedImages([]);
        setQueuedDocuments([]);
        setErrors({});
        setRedirecting(false);
        setSaveError(null);
        setSaveSuccess(null);
        setActiveTab("general");
        setUnlockedStepIndex(loadedProp ? TABS.length - 1 : 0);
        setCompletedSteps([]);
        setAiReview(null);

        if (loadedProp) {
          const descs: PropertyFormState["descriptions"] = {};
          for (const d of loadedProp.descriptions ?? []) {
            descs[Number(d.languageId)] = {
              shortDescription: d.shortDescription ?? "",
              mainDescription: d.mainDescription ?? "",
              enTranslation: Boolean(d.enTranslation),
            };
          }
          const editBaseState: PropertyFormState = {
            propertyId: loadedProp.propertyId,
            propertyRef: loadedProp.propertyRef,
            vendorId: loadedProp.vendorId ? String(loadedProp.vendorId) : "",
            vendorName: loadedProp.vendorName ?? "",
            propertyTypeId: loadedProp.propertyTypeId ? String(loadedProp.propertyTypeId) : "",
            propertyPartnerReference: loadedProp.propertyPartnerReference ?? "",
            statusId: loadedProp.statusId ? String(loadedProp.statusId) : "3",
            countryId: loadedProp.countryId ? String(loadedProp.countryId) : "2",
            regionId: loadedProp.regionId ? String(loadedProp.regionId) : "",
            areaId: loadedProp.areaId ? String(loadedProp.areaId) : "",
            postcodeId: loadedProp.postcodeId ? String(loadedProp.postcodeId) : "",
            catastroTaxValue: loadedProp.catastroTaxValue ?? "",
            listedByContactId: loadedProp.listedByContactId ? String(loadedProp.listedByContactId) : "",
            agentId: loadedProp.agentId ? String(loadedProp.agentId) : "",
            cadastralRef: loadedProp.cadastralRef ?? "",
            address: loadedProp.address ?? "",
            latitude: loadedProp.latitude !== null ? String(loadedProp.latitude) : "",
            longitude: loadedProp.longitude !== null ? String(loadedProp.longitude) : "",
            locationId: String(loadedProp.locationId ?? 0),
            viewsId: String(loadedProp.viewsId ?? 0),
            bedrooms: String(loadedProp.bedrooms ?? 0),
            bathrooms: String(loadedProp.bathrooms ?? 0),
            yearConstructed: loadedProp.yearConstructed ? String(loadedProp.yearConstructed) : "",
            plotSqm: loadedProp.plotSqm ? String(loadedProp.plotSqm) : "",
            builtSqm: loadedProp.builtSqm ? String(loadedProp.builtSqm) : "",
            terraceSqm: loadedProp.terraceSqm ? String(loadedProp.terraceSqm) : "",
            enSuiteSqm: loadedProp.enSuiteSqm ? String(loadedProp.enSuiteSqm) : "",
            annualIbi: loadedProp.annualIbi ? String(loadedProp.annualIbi) : "",
            annualRubbish: loadedProp.annualRubbish ? String(loadedProp.annualRubbish) : "",
            communityFees: loadedProp.communityFees ? String(loadedProp.communityFees) : "",
            vendorPriceNet: loadedProp.vendorPriceNet ? String(loadedProp.vendorPriceNet) : "",
            originalPrice: loadedProp.originalPrice ? String(loadedProp.originalPrice) : "",
            publicPrice: loadedProp.publicPrice ? String(loadedProp.publicPrice) : "",
            youtubeVideoId: loadedProp.youtubeVideoId ?? "",
            doorKey: loadedProp.doorKey ?? "",
            partnerId: loadedProp.partnerId ? String(loadedProp.partnerId) : "",
            vendorLawyerId: loadedProp.vendorLawyerId ? String(loadedProp.vendorLawyerId) : "",
            descriptions: descs,
            featureIds: loadedProp.featureIds ?? [],
          };
          setFormState(editBaseState);
          clearPendingExtraction();
        } else {
          const freshAddState = createInitialPropertyState(
            defaultPartnerIdRef.current,
            defaultMainContactIdRef.current,
          );
          setRefPreviewState({ typeId: 0, ref: null });

          if (sourceParam === "upload" && !appliedUploadRef.current) {
            const pending = loadPendingExtraction();
            clearPendingExtraction();
            if (pending) {
              appliedUploadRef.current = true;
              applyExtractionToForm(pending, loadedLookups, freshAddState);
            } else {
              setFormState(freshAddState);
            }
          } else {
            clearPendingExtraction();
            setFormState(freshAddState);
          }
        }
        setLoadedKey(targetLoadKey);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load Add/Edit Property form.");
      });

    return () => {
      active = false;
    };
  }, [editIdParam, sourceParam, targetLoadKey, applyExtractionToForm]);

  const activeTypeId = Number(formState.propertyTypeId);
  useEffect(() => {
    if (!activeTypeId || formState.propertyId) return;
    let active = true;
    previewNextPropertyRef(activeTypeId)
      .then((ref) => {
        if (active) setRefPreviewState({ typeId: activeTypeId, ref });
      })
      .catch(() => {
        if (active) setRefPreviewState({ typeId: activeTypeId, ref: null });
      });
    return () => {
      active = false;
    };
  }, [activeTypeId, formState.propertyId]);

  const nextRefPreview = !formState.propertyId && refPreviewState.typeId === activeTypeId ? refPreviewState.ref : null;

  const markDirty = useCallback((key: string) => {
    dirtyFieldsRef.current.add(key);
  }, []);

  const handleFieldChange = useCallback(
    (key: GeneralStringKey, value: string) => {
      markDirty(key);
      setFormState((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => {
        if (!prev[key]) return prev;
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    },
    [markDirty],
  );

  const handleChangeRegion = useCallback(
    (regionId: string) => {
      markDirty("regionId");
      setFormState((prev) => {
        const nextAreaOk =
          !lookups || !prev.areaId
            ? true
            : lookups.towns.some((t) => String(t.id) === prev.areaId && (!regionId || t.regionIds.includes(Number(regionId))));
        const nextPcOk =
          !lookups || !prev.postcodeId
            ? true
            : lookups.postcodes.some((p) => String(p.id) === prev.postcodeId && (!regionId || String(p.regionId) === regionId));
        return {
          ...prev,
          regionId,
          areaId: nextAreaOk ? prev.areaId : "",
          postcodeId: nextPcOk ? prev.postcodeId : "",
        };
      });
    },
    [lookups, markDirty],
  );

  const handleChangeTown = useCallback(
    (areaId: string) => {
      markDirty("areaId");
      setFormState((prev) => {
        if (!lookups || !areaId) return { ...prev, areaId, postcodeId: "" };
        const town = lookups.towns.find((t) => String(t.id) === areaId);
        const nextRegionId =
          town && (!prev.regionId || !town.regionIds.includes(Number(prev.regionId))) && town.regionIds.length === 1
            ? String(town.regionIds[0])
            : prev.regionId;
        const matchingPcs = lookups.postcodes.filter(
          (p) => String(p.areaId) === areaId && (!nextRegionId || String(p.regionId) === nextRegionId),
        );
        const nextPostcodeId =
          matchingPcs.some((p) => String(p.id) === prev.postcodeId)
            ? prev.postcodeId
            : matchingPcs.length === 1
              ? String(matchingPcs[0].id)
              : "";
        return {
          ...prev,
          regionId: nextRegionId,
          areaId,
          postcodeId: nextPostcodeId,
        };
      });
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.postcodeId;
        return copy;
      });
    },
    [lookups, markDirty],
  );

  const handleChangePostcode = useCallback(
    (postcodeId: string) => {
      markDirty("postcodeId");
      setFormState((prev) => {
        if (!lookups || !postcodeId) return { ...prev, postcodeId };
        const pc = lookups.postcodes.find((p) => String(p.id) === postcodeId);
        if (!pc) return { ...prev, postcodeId };
        return {
          ...prev,
          postcodeId,
          countryId: String(pc.countryId),
          regionId: String(pc.regionId),
          areaId: String(pc.areaId),
        };
      });
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.postcodeId;
        return copy;
      });
    },
    [lookups, markDirty],
  );

  const handleApplyModalExtraction = useCallback(
    (response: DocumentExtractionResponse) => {
      if (!lookups) return;
      clearPendingExtraction();
      const freshBase = createInitialPropertyState(
        defaultPartnerIdRef.current,
        defaultMainContactIdRef.current,
      );
      // Preserve any values the user manually edited before applying a new document.
      const baseWithManualEdits: PropertyFormState = { ...freshBase, descriptions: {} };
      for (const dirtyKey of dirtyFieldsRef.current) {
        if (dirtyKey.startsWith("desc:")) {
          const langId = Number(dirtyKey.split(":")[1]);
          if (Number.isFinite(langId) && formState.descriptions[langId]) {
            baseWithManualEdits.descriptions[langId] = formState.descriptions[langId];
          }
        } else if (dirtyKey === "features") {
          baseWithManualEdits.featureIds = formState.featureIds;
        } else if (dirtyKey in freshBase) {
          (baseWithManualEdits as unknown as Record<string, unknown>)[dirtyKey] =
            (formState as unknown as Record<string, unknown>)[dirtyKey];
        }
      }
      applyExtractionToForm(response, lookups, baseWithManualEdits);
      setUploadModalOpen(false);
    },
    [lookups, formState, applyExtractionToForm],
  );

  const handleDismissAiReview = useCallback(() => {
    setAiReview(null);
    clearPendingExtraction();
  }, []);

  const handleChangeDescription = useCallback(
    (languageId: number, part: "shortDescription" | "mainDescription" | "enTranslation", value: string | boolean) => {
      if (part === "shortDescription") markDirty(`desc:${languageId}:short`);
      if (part === "mainDescription") markDirty(`desc:${languageId}:main`);
      setFormState((prev) => {
        const cur = prev.descriptions[languageId] ?? {
          shortDescription: "",
          mainDescription: "",
          enTranslation: languageId === 1,
        };
        return {
          ...prev,
          descriptions: {
            ...prev.descriptions,
            [languageId]: {
              ...cur,
              [part]: value,
            },
          },
        };
      });
    },
    [markDirty],
  );

  const handleToggleFeature = useCallback(
    (featureId: number) => {
      markDirty("features");
      setFormState((prev) => {
        const exists = prev.featureIds.includes(featureId);
        return {
          ...prev,
          featureIds: exists ? prev.featureIds.filter((id) => id !== featureId) : [...prev.featureIds, featureId],
        };
      });
    },
    [markDirty],
  );

  const isEditRoute = Boolean(editIdParam);

  const handleSave = async () => {
    if (saving || redirecting) return;
    const currentStepIdx = TABS.findIndex((t) => t.id === activeTab);
    const isStepBasedAdd = !isEditRoute;
    const shouldPersistPropertyFields =
      !isStepBasedAdd || activeTab === "general" || activeTab === "descriptions" || activeTab === "features";

    if (shouldPersistPropertyFields) {
      const validationErrors = validatePropertyState(formState);
      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        setActiveTab("general");
        const msg = "Please complete the highlighted required fields in General before saving.";
        setSaveError(msg);
        pushToast("error", "Validation required", msg);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    const wasCreating = !formState.propertyId;

    try {
      let savedPropertyId = formState.propertyId;
      let savedPropertyRef = formState.propertyRef;
      const attachmentNotes: string[] = [];

      if (shouldPersistPropertyFields) {
        const result = await saveProperty(buildSavePayload(formState), formState.propertyId);
        savedPropertyId = result.propertyId;
        savedPropertyRef = result.propertyRef;
        clearPendingExtraction();

        if (wasCreating && queuedImages.length > 0) {
          try {
            await uploadPropertyImages(result.propertyId, queuedImages);
            attachmentNotes.push(`${queuedImages.length} image(s) uploaded`);
            setQueuedImages([]);
          } catch {
            attachmentNotes.push("queued images failed to upload (retry in Images tab)");
          }
        }
        if (wasCreating && queuedDocuments.length > 0) {
          let docOk = 0;
          for (const doc of queuedDocuments) {
            try {
              await uploadPropertyDocument(result.propertyId, doc);
              docOk += 1;
            } catch {
              // report partial below
            }
          }
          if (docOk > 0) attachmentNotes.push(`${docOk} document(s) attached`);
          setQueuedDocuments([]);
        }

        setFormState((prev) => ({
          ...prev,
          propertyId: result.propertyId,
          propertyRef: result.propertyRef,
        }));
      }

      if (savedPropertyId && savedPropertyRef) {
        setSaveSuccess({
          propertyId: savedPropertyId,
          propertyRef: savedPropertyRef,
          mode: wasCreating ? "created" : "updated",
          extraNote: attachmentNotes.length > 0 ? attachmentNotes.join(" · ") : undefined,
        });
      }

      if (isStepBasedAdd) {
        setCompletedSteps((prev) => (prev.includes(activeTab) ? prev : [...prev, activeTab]));
        const nextStep = TABS[currentStepIdx + 1];
        if (nextStep) {
          setUnlockedStepIndex((prev) => Math.max(prev, currentStepIdx + 1));
          setActiveTab(nextStep.id);
          window.scrollTo({ top: 0, behavior: "smooth" });
          const stepTitle = `Step ${currentStepIdx + 1} (${TABS[currentStepIdx]?.label}) completed`;
          const stepDetail = wasCreating
            ? `Property ${savedPropertyRef} created (ID: ${savedPropertyId}). Moved to ${nextStep.label}.`
            : `Saved changes${savedPropertyRef ? ` for ${savedPropertyRef}` : ""}. Moved to ${nextStep.label}.`;
          pushToast("success", stepTitle, stepDetail);
        } else {
          setRedirecting(true);
          clearPendingExtraction();
          pushToast(
            "success",
            `Property ${savedPropertyRef || ""} setup completed`.trim(),
            "All steps completed. Redirecting to Manage Properties...",
          );
        }
      } else {
        pushToast(
          "success",
          `Property ${savedPropertyRef || ""} updated`.trim(),
          attachmentNotes.length > 0 ? attachmentNotes.join(" · ") : "All changes have been saved.",
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save property.";
      setSaveError(msg);
      pushToast("error", "Could not save property", msg);
    } finally {
      setSaving(false);
    }
  };

  const isEditMode = Boolean(formState.propertyId);

  if (loading) return <GlobalLoader variant="content" />;

  if (loadError || !lookups) {
    return (
      <Alert tone="error" title="Unable to load Property form">
        <p>{loadError || "Lookup tables are unavailable."}</p>
      </Alert>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 pb-10">
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      {/* Clean Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-[26px]">
              {isEditMode ? "Edit Property" : "Add Property"}
            </h1>
            {formState.propertyRef ? (
              <Badge tone="brand">Ref: {formState.propertyRef}</Badge>
            ) : nextRefPreview ? (
              <Badge tone="neutral">Next Ref: {nextRefPreview}</Badge>
            ) : null}
          </div>
          <p className="text-sm text-fg-muted">
            {isEditMode
              ? "Update property details, descriptions, features, images, documents and history."
              : "Create a new property listing with complete details."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isEditMode && !editIdParam ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setUploadModalOpen(true)}
            >
              Upload Document
            </Button>
          ) : null}
          <Link
            href="/properties"
            onClick={handleLeaveToListing}
            className={buttonClassName({ variant: "secondary", size: "md" })}
          >
            Back
          </Link>
        </div>
      </header>

      {/* Compact AI Extraction Summary (dismisses without clearing populated form fields) */}
      {aiReview ? (
        <section className="flex flex-col gap-2 rounded-xl border border-brand-200 bg-surface px-4 py-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge tone="brand">{aiReview.fileName}</Badge>
              <span className="font-semibold text-fg">AI extraction completed</span>
              <span className="text-fg-subtle">&middot;</span>
              <span className="text-fg-muted">
                {aiReview.populatedCount} {aiReview.populatedCount === 1 ? "field" : "fields"} populated
              </span>
            </div>
            <button
              type="button"
              onClick={handleDismissAiReview}
              className="text-xs font-semibold text-fg-muted hover:text-fg hover:underline"
            >
              Dismiss Review
            </button>
          </div>

          {aiReview.missingOrUncertainCount > 0 || aiReview.conflictsCount > 0 || aiReview.warningsCount > 0 ? (
            <p className="text-xs text-warning-700">
              {aiReview.missingOrUncertainCount > 0
                ? `${aiReview.missingOrUncertainCount} field(s) could not be confidently matched from the document.`
                : ""}
              {aiReview.conflictsCount > 0
                ? ` ${aiReview.conflictsCount} conflicting value(s) detected.`
                : ""}
              {aiReview.warningsCount > 0
                ? ` ${aiReview.warningsCount} review note(s) flagged — please check values before saving.`
                : ""}
            </p>
          ) : null}
        </section>
      ) : null}

      {saveError ? (
        <Alert tone="error" title="Could not save property">
          <p>{saveError}</p>
        </Alert>
      ) : null}

      {saveSuccess ? (
        <Alert tone="info" title={`Property ${saveSuccess.mode === "created" ? "created" : "updated"} successfully`}>
          <p>
            Saved <strong>{saveSuccess.propertyRef}</strong> (ID: {saveSuccess.propertyId}).
            {saveSuccess.extraNote ? ` ${saveSuccess.extraNote}.` : " All changes have been recorded."}
          </p>
        </Alert>
      ) : null}

      {/* Full-Width Minimal Tabbed Workspace */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        {/* Clean Horizontal Step / Section Tabs */}
        <div
          className="flex items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-border px-4 sm:px-6"
          role="tablist"
          aria-label="Property sections"
        >
          {TABS.map((tab, index) => {
            const isActive = activeTab === tab.id;
            const isLocked = !isEditRoute && index > unlockedStepIndex;
            const isDone = !isEditRoute && completedSteps.includes(tab.id);

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-disabled={isLocked}
                disabled={isLocked}
                title={isLocked ? "Complete the previous step first" : undefined}
                onClick={() => {
                  if (!isLocked) setActiveTab(tab.id);
                }}
                className={cn(
                  "flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-sm transition-colors whitespace-nowrap",
                  isLocked
                    ? "cursor-not-allowed border-transparent font-medium text-fg-subtle opacity-45"
                    : isActive
                      ? "border-brand-600 font-semibold text-brand-700"
                      : "border-transparent font-medium text-fg-muted hover:border-border-strong hover:text-fg",
                )}
              >
                {!isEditRoute ? (
                  isDone ? (
                    <span
                      aria-hidden="true"
                      className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-success-50 text-success-700"
                    >
                      <Icon name="check" size={12} />
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums",
                        isActive
                          ? "bg-brand-600 text-white"
                          : isLocked
                            ? "bg-surface-muted text-fg-subtle"
                            : "bg-brand-50 text-brand-700",
                      )}
                    >
                      {index + 1}
                    </span>
                  )
                ) : (
                  <Icon name={tab.icon} size={15} className={isActive ? "text-brand-600" : "text-fg-subtle"} />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Body */}
        <div className="p-5 sm:p-6">
          {activeTab === "general" ? (
            <PropertyGeneralTab
              state={formState}
              lookups={lookups}
              vendorOptions={vendors}
              adminDisplayName={user?.name || "Admin"}
              errors={errors}
              onChangeField={handleFieldChange}
              onChangeRegion={handleChangeRegion}
              onChangeTown={handleChangeTown}
              onChangePostcode={handleChangePostcode}
            />
          ) : null}

          {activeTab === "descriptions" ? (
            <PropertyDescriptionsTab
              languages={lookups.languages}
              descriptions={formState.descriptions}
              onChangeDescription={handleChangeDescription}
            />
          ) : null}

          {activeTab === "features" ? (
            <PropertyFeaturesTab
              features={lookups.features}
              selectedFeatureIds={formState.featureIds}
              onToggleFeature={handleToggleFeature}
            />
          ) : null}

          {activeTab === "images" ? (
            <PropertyImagesTab
              propertyId={formState.propertyId}
              propertyRef={formState.propertyRef}
              queuedImages={queuedImages}
              onChangeQueuedImages={setQueuedImages}
            />
          ) : null}

          {activeTab === "documents" ? (
            <PropertyDocumentsTab
              propertyId={formState.propertyId}
              propertyRef={formState.propertyRef}
              queuedDocuments={queuedDocuments}
              onChangeQueuedDocuments={setQueuedDocuments}
            />
          ) : null}

          {activeTab === "history" ? (
            <PropertyHistoryTab propertyId={formState.propertyId} propertyRef={formState.propertyRef} />
          ) : null}

          {activeTab === "rating" ? (
            <PropertyRatingTab propertyId={formState.propertyId} propertyRef={formState.propertyRef} />
          ) : null}
        </div>

        {/* Clean Bottom Save Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-muted/30 px-5 py-4 sm:px-6">
          <div className="text-xs font-medium text-fg-muted">
            {!isEditRoute ? (
              <span>
                Step {TABS.findIndex((t) => t.id === activeTab) + 1} of {TABS.length}:{" "}
                <strong className="text-fg">{TABS.find((t) => t.id === activeTab)?.label}</strong>
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/properties"
              onClick={handleLeaveToListing}
              className={buttonClassName({ variant: "secondary", size: "md" })}
            >
              Cancel
            </Link>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={saving || redirecting}
              isLoading={saving || redirecting}
              onClick={handleSave}
            >
              {!isEditRoute
                ? TABS.findIndex((t) => t.id === activeTab) < TABS.length - 1
                  ? "Save & Continue"
                  : "Finish Setup"
                : "Save"}
            </Button>
          </div>
        </div>
      </div>

      {!isEditMode && !editIdParam ? (
        <PropertyDocumentUploadModal
          open={uploadModalOpen}
          lookups={lookups}
          onClose={() => setUploadModalOpen(false)}
          onApply={handleApplyModalExtraction}
        />
      ) : null}
    </div>
  );
}
