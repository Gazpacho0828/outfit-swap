"use client";

import { useState } from "react";
import {
  Columns2,
  Download,
  LayoutGrid,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { BeforeAfterSlider } from "./BeforeAfterSlider";
import type { GeneratedLook, UploadedPhoto } from "./types";

interface ReviewStudioProps {
  personPhoto: UploadedPhoto;
  looks: GeneratedLook[];
  activeLookId: string;
  regenerating: boolean;
  deleting: boolean;
  onSelectLook: (lookId: string) => void;
  onRegenerate: (look: GeneratedLook) => void;
  onTryAnother: () => void;
  onDeleteAll: () => void;
}

export function ReviewStudio({
  personPhoto,
  looks,
  activeLookId,
  regenerating,
  deleting,
  onSelectLook,
  onRegenerate,
  onTryAnother,
  onDeleteAll,
}: ReviewStudioProps) {
  const [viewMode, setViewMode] = useState<"slider" | "compare">("slider");
  const activeLook = looks.find((l) => l.lookId === activeLookId) || looks[0];

  if (!activeLook) return null;

  return (
    <section aria-labelledby="review-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="review-heading"
            className="text-3xl font-medium tracking-tight text-[var(--ink-primary)] sm:text-4xl"
          >
            {viewMode === "compare" ? "Compare looks" : activeLook.outfitLabel}
          </h1>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            {viewMode === "compare"
              ? `Side-by-side comparison (${looks.length} of 4 saved looks)`
              : `Replaced: ${activeLook.replaceArea.replace("_", " ")} · Drag slider to compare`}
          </p>
        </div>

        {/* Toggle Slider vs Side-by-side Compare (up to 4 looks) */}
        <div
          role="group"
          aria-label="Review layout"
          className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            aria-pressed={viewMode === "slider"}
            onClick={() => setViewMode("slider")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === "slider"
                ? "bg-[var(--ink-primary)] text-white"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            Slider
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "compare"}
            onClick={() => setViewMode("compare")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === "compare"
                ? "bg-[var(--ink-primary)] text-white"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Compare ({looks.length}/4)
          </button>
        </div>
      </div>

      {viewMode === "slider" ? (
        <div className="mx-auto max-w-md space-y-4">
          <BeforeAfterSlider
            beforeUrl={personPhoto.url}
            afterUrl={activeLook.url}
            outfitLabel={activeLook.outfitLabel}
          />

          {/* Primary review actions */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <a
              href={activeLook.downloadUrl}
              download
              className="col-span-2 inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] sm:col-span-1"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download
            </a>
            <button
              type="button"
              disabled={regenerating}
              onClick={() => onRegenerate(activeLook)}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${regenerating ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Regenerate
            </button>
            <button
              type="button"
              onClick={onTryAnother}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Try Another
            </button>
          </div>

          <p className="text-center text-xs text-[var(--ink-secondary)]">
            Downloads include a subtle &ldquo;AI-edited&rdquo; label and contain
            no EXIF metadata.
          </p>

          {/* Saved looks strip (up to 4) */}
          {looks.length > 1 && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Recent looks ({looks.length}/4)
              </p>
              <div className="grid grid-cols-4 gap-2">
                {looks.map((look) => {
                  const selected = look.lookId === activeLook.lookId;
                  return (
                    <button
                      key={look.lookId}
                      type="button"
                      onClick={() => onSelectLook(look.lookId)}
                      aria-label={`View ${look.outfitLabel}`}
                      className={`overflow-hidden rounded-xl border transition-all ${
                        selected
                          ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/25"
                          : "border-[var(--border-hairline)] opacity-80 hover:opacity-100"
                      }`}
                    >
                      <div className="aspect-[3/4] w-full bg-[var(--bg-subtle)]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={look.url}
                          alt={look.outfitLabel}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Side-by-side comparison grid for up to 4 looks */
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {looks.slice(0, 4).map((look, index) => (
              <article
                key={look.lookId}
                className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectLook(look.lookId);
                    setViewMode("slider");
                  }}
                  className="relative aspect-[3/4] w-full overflow-hidden bg-[var(--bg-subtle)] text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={look.url}
                    alt={`Look ${index + 1}: ${look.outfitLabel}`}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                  />
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Look {index + 1}
                  </span>
                </button>
                <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <div>
                    <p className="line-clamp-2 text-xs font-semibold text-[var(--ink-primary)]">
                      {look.outfitLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] capitalize text-[var(--ink-secondary)]">
                      {look.replaceArea.replace("_", " ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLook(look.lookId);
                        setViewMode("slider");
                      }}
                      className="flex-1 rounded-full border border-[var(--border-hairline)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      Inspect
                    </button>
                    <a
                      href={look.downloadUrl}
                      download
                      aria-label={`Download ${look.outfitLabel} (AI-edited)`}
                      className="inline-flex items-center justify-center rounded-full bg-[var(--accent)] p-1.5 text-white hover:bg-[var(--accent-hover)]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            ))}

            {looks.length < 4 && (
              <button
                type="button"
                onClick={onTryAnother}
                className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/60 p-4 text-center text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Plus className="h-6 w-6" aria-hidden="true" />
                <span className="text-xs font-semibold">Add another look</span>
                <span className="text-[11px]">Up to 4 side-by-side</span>
              </button>
            )}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={onTryAnother}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Try Another Outfit
            </button>
          </div>
        </div>
      )}

      {/* Privacy & immediate deletion card */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 p-4 sm:flex-row sm:items-center">
        <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
          Your original photo and generated outfits are encrypted and auto-delete
          within 24 hours. Want them gone immediately?
        </p>
        <button
          type="button"
          disabled={deleting}
          onClick={onDeleteAll}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d9b3b3] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)] disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          {deleting ? "Deleting…" : "Delete now"}
        </button>
      </div>
    </section>
  );
}
