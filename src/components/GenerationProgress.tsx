"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { UploadedPhoto } from "./types";

interface GenerationProgressProps {
  personPhoto: UploadedPhoto;
  outfitLabel: string;
}

const STAGES = [
  "Checking outfit safety & framing…",
  "Tailoring fabric drape & lighting…",
  "Preserving face, pose & background…",
  "Running final safety check…",
];

export function GenerationProgress({
  personPhoto,
  outfitLabel,
}: GenerationProgressProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % STAGES.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      aria-live="polite"
      aria-busy="true"
      className="mx-auto max-w-md space-y-5 text-center"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={personPhoto.url}
          alt="Portrait being styled"
          className="h-full w-full object-cover opacity-80 blur-[1px] transition-all"
        />
        <div className="absolute inset-0 bg-black/20" />
        <div className="animate-scan pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-transparent via-white/35 to-transparent" />
        <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-[var(--ink-primary)]/85 px-4 py-3 text-left text-white backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold tracking-wide text-white/75">
                {outfitLabel}
              </p>
              <p className="text-sm font-medium">{STAGES[stageIndex]}</p>
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs text-[var(--ink-secondary)]">
        Failed or timed-out attempts never count toward your limit.
      </p>
    </section>
  );
}
