"use client";

import { useState } from "react";
import { Checkbox } from "@/components/ui/Checkbox";
import { cn } from "@/lib/cn";
import type { LanguageLookup, PropertyFormState } from "@/types/propertyForm";

interface PropertyDescriptionsTabProps {
  languages: LanguageLookup[];
  descriptions: PropertyFormState["descriptions"];
  onChangeDescription: (
    languageId: number,
    part: "shortDescription" | "mainDescription" | "enTranslation",
    value: string | boolean,
  ) => void;
}

export function PropertyDescriptionsTab({
  languages,
  descriptions,
  onChangeDescription,
}: PropertyDescriptionsTabProps) {
  const [activeLangId, setActiveLangId] = useState<number>(languages[0]?.id ?? 1);
  const currentLang = languages.find((l) => l.id === activeLangId) ?? languages[0];
  const entry = currentLang
    ? descriptions[currentLang.id] ?? {
        shortDescription: "",
        mainDescription: "",
        enTranslation: currentLang.code === "EN",
      }
    : { shortDescription: "", mainDescription: "", enTranslation: false };

  const hasAnyText = Boolean(entry.shortDescription.trim() || entry.mainDescription.trim());

  const handleClearLanguage = () => {
    if (!currentLang) return;
    onChangeDescription(currentLang.id, "shortDescription", "");
    onChangeDescription(currentLang.id, "mainDescription", "");
  };

  return (
    <div className="space-y-6 pt-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold tracking-tight text-fg">Descriptions by Language</h3>
          <p className="mt-0.5 text-xs text-fg-muted">
            Select a language below to write or edit the listing summary and full property description.
          </p>
        </div>
        {hasAnyText ? (
          <button
            type="button"
            onClick={handleClearLanguage}
            className="text-xs font-semibold text-fg-muted transition-colors hover:text-danger-600"
          >
            Clear {currentLang?.name} text
          </button>
        ) : null}
      </div>

      {/* Horizontal language selector */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4" role="tablist" aria-label="Description languages">
        {languages.map((lang) => {
          const d = descriptions[lang.id];
          const populated = Boolean(d?.shortDescription?.trim() || d?.mainDescription?.trim());
          const isActive = activeLangId === lang.id;

          return (
            <button
              key={lang.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveLangId(lang.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors",
                isActive
                  ? "border-brand-600 bg-brand-600 text-white shadow-xs"
                  : populated
                    ? "border-brand-200 bg-brand-50/70 text-brand-700 hover:bg-brand-100/70"
                    : "border-border bg-surface text-fg-muted hover:bg-surface-muted hover:text-fg",
              )}
            >
              <span>
                {lang.name} <span className="opacity-75">({lang.code})</span>
              </span>
              {populated ? (
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                    isActive ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-700",
                  )}
                >
                  Saved
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {currentLang ? (
        <div className="space-y-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor={`short-desc-${currentLang.id}`} className="text-xs font-semibold text-fg">
                Short Description ({currentLang.name})
              </label>
              <span className="text-xs text-fg-subtle tabular-nums">{entry.shortDescription.length} / 250</span>
            </div>
            <input
              id={`short-desc-${currentLang.id}`}
              type="text"
              maxLength={250}
              value={entry.shortDescription}
              onChange={(e) => onChangeDescription(currentLang.id, "shortDescription", e.target.value)}
              placeholder={`Enter a concise summary in ${currentLang.name}...`}
              className="h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg placeholder:text-fg-subtle transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            />
            <p className="mt-1 text-[11px] text-fg-subtle">
              Used as the listing headline across property cards and exports.
            </p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor={`main-desc-${currentLang.id}`} className="text-xs font-semibold text-fg">
                Main Description ({currentLang.name})
              </label>
              <span className="text-xs text-fg-subtle tabular-nums">{entry.mainDescription.length} / 3000</span>
            </div>
            <textarea
              id={`main-desc-${currentLang.id}`}
              rows={9}
              maxLength={3000}
              value={entry.mainDescription}
              onChange={(e) => onChangeDescription(currentLang.id, "mainDescription", e.target.value)}
              placeholder={`Write the full property overview, layout, outdoor areas and local highlights in ${currentLang.name}...`}
              className="w-full rounded-lg border border-border-strong bg-surface px-3.5 py-3 text-sm leading-relaxed text-fg placeholder:text-fg-subtle transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            />
          </div>

          {currentLang.code !== "EN" ? (
            <div className="pt-1">
              <Checkbox
                checked={entry.enTranslation}
                onChange={(e) => onChangeDescription(currentLang.id, "enTranslation", e.target.checked)}
                label={`Translation completed from English (${currentLang.code})`}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
