"use client";

import { AlertCircle, X } from "lucide-react";
import type { ApiErrorPayload } from "./types";

interface ErrorBannerProps {
  error: ApiErrorPayload | null;
  onDismiss: () => void;
}

export function ErrorBanner({ error, onDismiss }: ErrorBannerProps) {
  if (!error) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-2xl border border-[#e6c4c4] bg-[var(--danger-soft)] p-4 text-[var(--ink-primary)] shadow-xs"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold text-[var(--danger)]">
            {error.title}
          </p>
          <p className="text-sm leading-relaxed text-[var(--ink-primary)]">
            {error.message}
          </p>
          {error.tip && (
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              Tip: {error.tip}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error message"
          className="rounded-lg p-1 text-[var(--ink-secondary)] transition-colors hover:bg-black/5 hover:text-[var(--ink-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
