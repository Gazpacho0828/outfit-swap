"use client";

import { useRef, useState } from "react";
import {
  Camera,
  Check,
  Loader2,
  ShieldCheck,
  Sun,
  Upload,
  User,
  UserCheck,
} from "lucide-react";
import type { UploadedPhoto } from "./types";

interface UploadStepProps {
  photo: UploadedPhoto | null;
  consentConfirmed: boolean;
  uploading: boolean;
  retentionHours: number;
  onSelectFile: (file: File) => void;
  onToggleConsent: (checked: boolean) => void;
  onContinue: () => void;
  onReplacePhoto: () => void;
}

const ACCEPTED_TYPES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

const PHOTO_TIPS = [
  { icon: User, label: "One person" },
  { icon: UserCheck, label: "Front-facing" },
  { icon: Sun, label: "Good lighting" },
  { icon: ShieldCheck, label: "Full or half body" },
];

export function UploadStep({
  photo,
  consentConfirmed,
  uploading,
  retentionHours,
  onSelectFile,
  onToggleConsent,
  onContinue,
  onReplacePhoto,
}: UploadStepProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onSelectFile(file);
    }
  };

  return (
    <section aria-labelledby="upload-heading" className="space-y-6">
      <div className="space-y-1.5">
        <h1
          id="upload-heading"
          className="text-3xl font-medium tracking-tight text-[var(--ink-primary)] sm:text-4xl"
        >
          Start with your photo
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Upload a clear portrait. Metadata is stripped automatically and files
          delete within {retentionHours} hours.
        </p>
      </div>

      {/* Hidden inputs for file picker & phone camera */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Choose a portrait photo from your device"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Take a photo with your camera"
      />

      {!photo ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-12 text-center transition-colors sm:py-16 ${
            dragActive
              ? "border-[var(--accent)] bg-[var(--accent-soft)]"
              : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
          }`}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2
                className="h-8 w-8 animate-spin text-[var(--accent)]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[var(--ink-primary)]">
                Checking photo quality &amp; stripping metadata…
              </p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--ink-primary)]">
                <Upload className="h-6 w-6" aria-hidden="true" />
              </div>

              <p className="text-base font-medium text-[var(--ink-primary)]">
                Drop a photo here, or select below
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                JPG, PNG, WebP, or HEIC · Up to 10 MB
              </p>

              <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5 sm:max-w-sm sm:flex-row">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Choose Photo
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Use Camera
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-[minmax(0,260px)_1fr] sm:items-start">
          <div className="relative overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <div className="aspect-[3/4] w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt="Your uploaded portrait photo"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                Metadata stripped
              </span>
              <button
                type="button"
                onClick={() => {
                  onReplacePhoto();
                  fileInputRef.current?.click();
                }}
                className="text-xs font-semibold text-[var(--accent)] underline-offset-2 hover:underline"
              >
                Change
              </button>
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Step 2 · Required Confirmation
              </p>

              <label
                htmlFor="consent-checkbox"
                className="mt-3 flex cursor-pointer items-start gap-3.5"
              >
                <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                  <input
                    id="consent-checkbox"
                    type="checkbox"
                    checked={consentConfirmed}
                    onChange={(e) => onToggleConsent(e.target.checked)}
                    className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border border-[var(--border-strong)] bg-white checked:border-[var(--accent)] checked:bg-[var(--accent)]"
                  />
                  <Check
                    className="pointer-events-none absolute h-3.5 w-3.5 text-white opacity-0 peer-checked:opacity-100"
                    strokeWidth={3}
                    aria-hidden="true"
                  />
                </span>
                <span className="text-sm leading-relaxed text-[var(--ink-primary)]">
                  This is a photo of me, or I have this person&apos;s permission,
                  and everyone pictured is 18 or older.
                </span>
              </label>

              <button
                type="button"
                disabled={!consentConfirmed}
                onClick={onContinue}
                className="mt-5 w-full rounded-full bg-[var(--accent)] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Continue to Outfits
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              Photos are encrypted in private temporary storage, never used for
              AI training, and auto-deleted within {retentionHours} hours.
            </p>
          </div>
        </div>
      )}

      {/* Photo tips strip */}
      <div
        aria-label="Tips for best results"
        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-4"
      >
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
          Tips for best results
        </p>
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {PHOTO_TIPS.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex items-center gap-2 rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <Icon
                className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
