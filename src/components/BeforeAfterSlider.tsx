"use client";

import { useCallback, useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  outfitLabel: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  outfitLabel,
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.min(100, Math.max(0, Math.round(raw))));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPosition((p) => Math.max(0, p - 5));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPosition((p) => Math.min(100, p + 5));
    } else if (e.key === "Home") {
      e.preventDefault();
      setPosition(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setPosition(100);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative aspect-[3/4] w-full touch-none select-none overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] shadow-sm"
    >
      {/* After (Generated Look) — full base layer */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={afterUrl}
        alt={`Generated outfit preview: ${outfitLabel}`}
        draggable={false}
        className="h-full w-full object-cover"
      />

      {/* Before (Original Photo) — clipped from left to slider position */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeUrl}
          alt="Original uploaded photo"
          draggable={false}
          className="h-full w-full object-cover"
        />
      </div>

      {/* Corner labels */}
      <span className="pointer-events-none absolute left-3.5 top-3.5 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium tracking-wide text-white backdrop-blur-xs">
        Before
      </span>
      <span className="pointer-events-none absolute right-3.5 top-3.5 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium tracking-wide text-white backdrop-blur-xs">
        After · AI-edited
      </span>

      {/* Divider line & accessible handle */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Compare original and generated outfit"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={position}
        aria-valuetext={`${position}% original photo visible`}
        onKeyDown={handleKeyDown}
        style={{ left: `${position}%` }}
        className="absolute inset-y-0 -ml-px w-0.5 cursor-ew-resize bg-white/95 shadow-[0_0_8px_rgba(0,0,0,0.45)]"
      >
        <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white text-[var(--ink-primary)] shadow-md">
          <MoveHorizontal className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
