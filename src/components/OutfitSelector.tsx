"use client";

import { useRef } from "react";
import {
  Camera,
  Check,
  Loader2,
  Shirt,
  Sparkles,
  Type,
  Upload,
} from "lucide-react";
import { GarmentIllustration } from "./GarmentIllustration";
import type {
  OutfitDraft,
  OutfitMode,
  OutfitPreset,
  PresetCategory,
  ReplaceArea,
  UploadedPhoto,
} from "./types";

interface OutfitSelectorProps {
  personPhoto: UploadedPhoto;
  categories: Array<{ id: PresetCategory; label: string }>;
  presets: OutfitPreset[];
  draft: OutfitDraft;
  uploadingGarment: boolean;
  generating: boolean;
  onChangeDraft: (patch: Partial<OutfitDraft>) => void;
  onUploadGarment: (file: File) => void;
  onGenerate: () => void;
  onBackToPhoto: () => void;
}

const REPLACE_AREAS: Array<{ id: ReplaceArea; label: string }> = [
  { id: "full_outfit", label: "Full outfit" },
  { id: "top", label: "Top" },
  { id: "bottom", label: "Bottom" },
  { id: "outerwear", label: "Outerwear" },
];

const PROMPT_SUGGESTIONS = [
  "Navy double-breasted suit, white shirt",
  "Cream cashmere sweater and charcoal wool trousers",
  "Olive linen overshirt over a crisp white tee",
];

const ACCEPTED_TYPES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

export function OutfitSelector({
  personPhoto,
  categories,
  presets,
  draft,
  uploadingGarment,
  generating,
  onChangeDraft,
  onUploadGarment,
  onGenerate,
  onBackToPhoto,
}: OutfitSelectorProps) {
  const garmentFileRef = useRef<HTMLInputElement>(null);
  const garmentCamRef = useRef<HTMLInputElement>(null);

  const visiblePresets = presets.filter((p) => p.category === draft.category);

  const canGenerate =
    !generating &&
    !uploadingGarment &&
    ((draft.mode === "preset" && Boolean(draft.presetId)) ||
      (draft.mode === "garment_upload" && Boolean(draft.garmentPhoto)) ||
      (draft.mode === "text_prompt" && draft.textPrompt.trim().length >= 3));

  const setMode = (mode: OutfitMode) => {
    onChangeDraft({ mode });
  };

  return (
    <section aria-labelledby="outfit-heading" className="space-y-6 pb-20 sm:pb-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h1
            id="outfit-heading"
            className="text-3xl font-medium tracking-tight text-[var(--ink-primary)] sm:text-4xl"
          >
            Choose an outfit
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            Only the selected clothing changes—your face, pose, and background
            stay intact.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToPhoto}
          className="group relative h-14 w-11 shrink-0 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
          title="Change uploaded portrait"
          aria-label="Change uploaded portrait"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={personPhoto.url}
            alt="Your portrait thumbnail"
            className="h-full w-full object-cover"
          />
          <span className="sr-only">Change photo</span>
        </button>
      </div>

      {/* Replace area selector */}
      <div className="space-y-2">
        <span
          id="replace-area-label"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]"
        >
          What to replace
        </span>
        <div
          role="radiogroup"
          aria-labelledby="replace-area-label"
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {REPLACE_AREAS.map((area) => {
            const active = draft.replaceArea === area.id;
            return (
              <button
                key={area.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeDraft({ replaceArea: area.id })}
                className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {area.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode tabs: Gallery / Upload garment / Describe */}
      <div
        role="tablist"
        aria-label="Outfit input method"
        className="grid grid-cols-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
      >
        {(
          [
            { id: "preset", label: "Gallery", icon: Shirt },
            { id: "garment_upload", label: "Garment Photo", icon: Upload },
            { id: "text_prompt", label: "Describe", icon: Type },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = draft.mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
                active
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Panel 1: Preset Gallery */}
      {draft.mode === "preset" && (
        <div role="tabpanel" aria-label="Preset outfit gallery" className="space-y-4">
          <div
            className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none]"
            role="tablist"
            aria-label="Outfit categories"
          >
            {categories.map((cat) => {
              const active = draft.category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    const firstInCat = presets.find((p) => p.category === cat.id);
                    onChangeDraft({
                      category: cat.id,
                      presetId: firstInCat?.id || draft.presetId,
                      replaceArea:
                        firstInCat?.defaultReplaceArea || draft.replaceArea,
                    });
                  }}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[var(--ink-primary)] text-white"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {visiblePresets.map((preset) => {
              const selected = draft.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    onChangeDraft({
                      presetId: preset.id,
                      replaceArea: preset.defaultReplaceArea,
                    })
                  }
                  className={`group relative flex flex-col rounded-2xl border p-2.5 text-left transition-all ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--bg-surface)] ring-2 ring-[var(--accent)]/20"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <GarmentIllustration preset={preset} />
                  {selected && (
                    <span className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-xs">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                  )}
                  <div className="mt-2.5 px-0.5">
                    <p className="text-sm font-semibold leading-snug text-[var(--ink-primary)]">
                      {preset.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {preset.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Panel 2: Upload Garment Photo */}
      {draft.mode === "garment_upload" && (
        <div role="tabpanel" aria-label="Upload garment photo" className="space-y-4">
          <input
            ref={garmentFileRef}
            type="file"
            accept={ACCEPTED_TYPES}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadGarment(file);
              e.target.value = "";
            }}
            className="sr-only"
            aria-label="Choose a garment photo"
          />
          <input
            ref={garmentCamRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadGarment(file);
              e.target.value = "";
            }}
            className="sr-only"
            aria-label="Photograph a garment"
          />

          {!draft.garmentPhoto ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-10 text-center">
              {uploadingGarment ? (
                <div className="flex flex-col items-center gap-2.5 py-4">
                  <Loader2
                    className="h-7 w-7 animate-spin text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-[var(--ink-primary)]">
                    Checking garment photo…
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">
                    Upload a flat-lay, hanger, or catalog photo of a garment
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    JPG, PNG, WebP, or HEIC · Up to 10 MB
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => garmentFileRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-full bg-[var(--ink-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      Choose Garment
                    </button>
                    <button
                      type="button"
                      onClick={() => garmentCamRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      Take Photo
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
              <div className="h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={draft.garmentPhoto.url}
                  alt="Uploaded garment preview"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                  {draft.garmentPhoto.fileName}
                </p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Ready for virtual try-on
                </p>
                <button
                  type="button"
                  onClick={() => garmentFileRef.current?.click()}
                  className="text-xs font-semibold text-[var(--accent)] underline-offset-2 hover:underline"
                >
                  Choose another garment
                </button>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="garment-note"
              className="block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Optional styling note (e.g. &ldquo;tuck in shirt&rdquo;,
              &ldquo;open jacket&rdquo;)
            </label>
            <input
              id="garment-note"
              type="text"
              maxLength={120}
              value={draft.textPrompt}
              onChange={(e) => onChangeDraft({ textPrompt: e.target.value })}
              placeholder="Optional fit detail…"
              className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
          </div>
        </div>
      )}

      {/* Panel 3: Text Description */}
      {draft.mode === "text_prompt" && (
        <div role="tabpanel" aria-label="Describe outfit in text" className="space-y-3">
          <label
            htmlFor="outfit-description"
            className="block text-sm font-medium text-[var(--ink-primary)]"
          >
            Describe the outfit
          </label>
          <textarea
            id="outfit-description"
            rows={3}
            maxLength={300}
            value={draft.textPrompt}
            onChange={(e) => onChangeDraft({ textPrompt: e.target.value })}
            placeholder='e.g. "navy double-breasted suit, white shirt"'
            className="w-full resize-none rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onChangeDraft({ textPrompt: suggestion })}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  {suggestion}
                </button>
              ))}
            </div>
            <span className="text-xs text-[var(--ink-muted)]">
              {draft.textPrompt.length}/300
            </span>
          </div>
        </div>
      )}

      {/* Primary Generate CTA (sticky on mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 px-4 py-3 backdrop-blur-md sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto max-w-3xl">
          <button
            type="button"
            disabled={!canGenerate}
            onClick={onGenerate}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generate Look
          </button>
        </div>
      </div>
    </section>
  );
}
