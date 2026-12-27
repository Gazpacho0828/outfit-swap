"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Shield, Trash2 } from "lucide-react";
import { ErrorBanner } from "./ErrorBanner";
import { GenerationProgress } from "./GenerationProgress";
import { OutfitSelector } from "./OutfitSelector";
import { ReviewStudio } from "./ReviewStudio";
import { UploadStep } from "./UploadStep";
import type {
  ApiErrorPayload,
  GeneratedLook,
  OutfitDraft,
  OutfitPreset,
  PresetCategory,
  SessionInfo,
  UploadedPhoto,
} from "./types";

type AppStep = "upload" | "outfit" | "generating" | "review";

interface OutfitSwapAppProps {
  categories: Array<{ id: PresetCategory; label: string }>;
  presets: OutfitPreset[];
}

const CLIENT_MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;

export function OutfitSwapApp({ categories, presets }: OutfitSwapAppProps) {
  const [step, setStep] = useState<AppStep>("upload");
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [personPhoto, setPersonPhoto] = useState<UploadedPhoto | null>(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [draft, setDraft] = useState<OutfitDraft>({
    mode: "preset",
    replaceArea: presets[0]?.defaultReplaceArea || "full_outfit",
    category: categories[0]?.id || "business",
    presetId: presets[0]?.id || "",
    garmentPhoto: null,
    textPrompt: "",
  });

  const [looks, setLooks] = useState<GeneratedLook[]>([]);
  const [activeLookId, setActiveLookId] = useState<string>("");

  const [uploadingPerson, setUploadingPerson] = useState(false);
  const [uploadingGarment, setUploadingGarment] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [generatingLabel, setGeneratingLabel] = useState("Styling outfit");

  const [error, setError] = useState<ApiErrorPayload | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SessionInfo | null) => {
        if (data) setSession(data);
      })
      .catch(() => {
        // Session will initialize automatically on first upload
      });
  }, []);

  const validateClientFile = (file: File): ApiErrorPayload | null => {
    if (file.size > CLIENT_MAX_BYTES) {
      return {
        code: "FILE_TOO_LARGE",
        title: "File exceeds 10 MB",
        message:
          "That image is larger than our 10 MB limit. Please pick a smaller photo or export it as JPG/WebP.",
      };
    }
    const validMime =
      file.type === "" ||
      /^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(file.type);
    const validExt = ALLOWED_EXTENSIONS.test(file.name);
    if (!validMime && !validExt) {
      return {
        code: "UNSUPPORTED_FILE",
        title: "Unsupported file format",
        message: "Please upload a JPG, PNG, WebP, or HEIC image file up to 10 MB.",
      };
    }
    return null;
  };

  const uploadPhoto = async (
    file: File,
    kind: "person" | "garment"
  ): Promise<UploadedPhoto | null> => {
    setError(null);
    setNotice(null);

    const clientErr = validateClientFile(file);
    if (clientErr) {
      setError(clientErr);
      return null;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("kind", kind);

    if (kind === "person") setUploadingPerson(true);
    else setUploadingGarment(true);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(
          json.error || {
            code: "UNSUPPORTED_FILE",
            title: "Upload failed",
            message: "We couldn't process that photo. Please try another image.",
          }
        );
        return null;
      }

      return {
        assetId: json.assetId,
        url: json.url,
        width: json.width,
        height: json.height,
        expiresAt: json.expiresAt,
        fileName: file.name,
      };
    } catch {
      setError({
        code: "PROVIDER_ERROR",
        title: "Network error",
        message: "Could not upload your photo. Please check your connection and retry.",
      });
      return null;
    } finally {
      if (kind === "person") setUploadingPerson(false);
      else setUploadingGarment(false);
    }
  };

  const handlePersonSelect = async (file: File) => {
    const uploaded = await uploadPhoto(file, "person");
    if (uploaded) {
      setPersonPhoto(uploaded);
      setLooks([]);
      setActiveLookId("");
      setConsentConfirmed(false);
    }
  };

  const handleGarmentSelect = async (file: File) => {
    const uploaded = await uploadPhoto(file, "garment");
    if (uploaded) {
      setDraft((prev) => ({ ...prev, garmentPhoto: uploaded }));
    }
  };

  const runGeneration = async (params: {
    mode: OutfitDraft["mode"];
    replaceArea: OutfitDraft["replaceArea"];
    presetId?: string;
    garmentAssetId?: string;
    textPrompt?: string;
    label: string;
    seed?: number;
  }) => {
    if (!personPhoto) return;
    setError(null);
    setNotice(null);
    setGenerating(true);
    setGeneratingLabel(params.label);
    setStep("generating");

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          personAssetId: personPhoto.assetId,
          consentConfirmed,
          mode: params.mode,
          replaceArea: params.replaceArea,
          presetId: params.mode === "preset" ? params.presetId : undefined,
          garmentAssetId:
            params.mode === "garment_upload" ? params.garmentAssetId : undefined,
          textPrompt: params.textPrompt?.trim() || undefined,
          seed: params.seed,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(
          json.error || {
            code: "PROVIDER_ERROR",
            title: "Generation failed",
            message:
              "Something went wrong. Your attempt was not counted toward your limit.",
          }
        );
        setStep(looks.length > 0 ? "review" : "outfit");
        return;
      }

      const newLook: GeneratedLook = {
        lookId: json.lookId,
        url: json.url,
        downloadUrl: json.downloadUrl,
        expiresAt: json.expiresAt,
        outfitLabel: json.outfitLabel,
        replaceArea: json.replaceArea,
        mode: json.mode,
        presetId: params.presetId,
        garmentAssetId: params.garmentAssetId,
        textPrompt: params.textPrompt,
        provider: json.provider,
        modelUsed: json.modelUsed,
        isMock: json.isMock,
        seedUsed: json.seedUsed,
        createdAt: Date.now(),
      };

      // Retain up to 4 looks for side-by-side comparison
      setLooks((prev) => [newLook, ...prev].slice(0, 4));
      setActiveLookId(newLook.lookId);
      if (json.quota) {
        setSession((prev) => (prev ? { ...prev, quota: json.quota } : prev));
      }
      setStep("review");
    } catch {
      setError({
        code: "API_TIMEOUT",
        title: "Connection interrupted",
        message:
          "The request timed out before finishing. Your attempt was not counted toward your limit.",
      });
      setStep(looks.length > 0 ? "review" : "outfit");
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateFromDraft = () => {
    const selectedPreset = presets.find((p) => p.id === draft.presetId);
    const label =
      draft.mode === "preset"
        ? selectedPreset?.name || "Preset Look"
        : draft.mode === "garment_upload"
        ? draft.garmentPhoto?.fileName || "Uploaded Garment"
        : draft.textPrompt.trim();

    runGeneration({
      mode: draft.mode,
      replaceArea: draft.replaceArea,
      presetId: draft.presetId,
      garmentAssetId: draft.garmentPhoto?.assetId,
      textPrompt: draft.textPrompt,
      label,
    });
  };

  const handleRegenerate = (look: GeneratedLook) => {
    const freshSeed = Math.floor(Math.random() * 2_000_000_000);
    runGeneration({
      mode: look.mode,
      replaceArea: look.replaceArea,
      presetId: look.presetId,
      garmentAssetId: look.garmentAssetId,
      textPrompt: look.textPrompt,
      label: look.outfitLabel,
      seed: freshSeed,
    });
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    setError(null);
    try {
      await fetch("/api/session", { method: "DELETE" });
      setPersonPhoto(null);
      setConsentConfirmed(false);
      setLooks([]);
      setActiveLookId("");
      setDraft((prev) => ({ ...prev, garmentPhoto: null, textPrompt: "" }));
      setStep("upload");
      setNotice(
        "All uploaded photos and generated outfits were permanently deleted."
      );
      const fresh = await fetch("/api/session");
      if (fresh.ok) setSession(await fresh.json());
    } catch {
      setError({
        code: "PROVIDER_ERROR",
        title: "Could not delete right now",
        message: "Please try clicking Delete now again.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const stepNumber = step === "upload" ? 1 : step === "outfit" ? 2 : 3;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => {
              if (!generating) setStep(personPhoto && consentConfirmed ? "outfit" : "upload");
            }}
            className="flex items-baseline gap-2 text-left"
          >
            <span className="font-editorial text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Outfit Swap
            </span>
            {session?.isMock && (
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                Mock mode
              </span>
            )}
          </button>

          <div className="flex items-center gap-2.5">
            {session && (
              <span
                className="hidden rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--ink-secondary)] sm:inline-flex"
                title="Successful generations remaining in current rate-limit window"
              >
                {session.quota.remaining}/{session.quota.limit} looks left
              </span>
            )}

            {(personPhoto || looks.length > 0) && (
              <button
                type="button"
                disabled={deleting || generating}
                onClick={handleDeleteAll}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)] disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete now</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        {/* Step indicator */}
        <nav aria-label="Progress" className="mb-7">
          <ol className="flex items-center gap-2 text-xs font-medium">
            {[
              { num: 1, label: "Photo & 18+ Confirm" },
              { num: 2, label: "Choose Outfit" },
              { num: 3, label: "Review & Compare" },
            ].map((item, idx) => {
              const active = stepNumber === item.num;
              const completed = stepNumber > item.num;
              return (
                <li key={item.num} className="flex items-center gap-2">
                  <span
                    aria-current={active ? "step" : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors ${
                      active
                        ? "bg-[var(--ink-primary)] text-white"
                        : completed
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    <span className="font-semibold">{item.num}</span>
                    <span className="hidden xs:inline sm:inline">{item.label}</span>
                  </span>
                  {idx < 2 && (
                    <span
                      className="h-px w-4 bg-[var(--border-strong)]"
                      aria-hidden="true"
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Notices & friendly errors */}
        <div className="mb-6 space-y-3">
          {notice && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#c6decb] bg-[#f2f9f4] px-4 py-3 text-sm text-[#1f5130]"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                {notice}
              </span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-xs font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          <ErrorBanner error={error} onDismiss={() => setError(null)} />
        </div>

        {/* Active Step View */}
        {step === "upload" && (
          <UploadStep
            photo={personPhoto}
            consentConfirmed={consentConfirmed}
            uploading={uploadingPerson}
            retentionHours={session?.retentionHours ?? 24}
            onSelectFile={handlePersonSelect}
            onToggleConsent={setConsentConfirmed}
            onContinue={() => {
              setError(null);
              setStep("outfit");
            }}
            onReplacePhoto={() => {
              setError(null);
            }}
          />
        )}

        {step === "outfit" && personPhoto && (
          <OutfitSelector
            personPhoto={personPhoto}
            categories={categories}
            presets={presets}
            draft={draft}
            uploadingGarment={uploadingGarment}
            generating={generating}
            onChangeDraft={(patch) =>
              setDraft((prev) => ({ ...prev, ...patch }))
            }
            onUploadGarment={handleGarmentSelect}
            onGenerate={handleGenerateFromDraft}
            onBackToPhoto={() => setStep("upload")}
          />
        )}

        {step === "generating" && personPhoto && (
          <GenerationProgress
            personPhoto={personPhoto}
            outfitLabel={generatingLabel}
          />
        )}

        {step === "review" && personPhoto && (
          <ReviewStudio
            personPhoto={personPhoto}
            looks={looks}
            activeLookId={activeLookId}
            regenerating={generating}
            deleting={deleting}
            onSelectLook={setActiveLookId}
            onRegenerate={handleRegenerate}
            onTryAnother={() => {
              setError(null);
              setStep("outfit");
            }}
            onDeleteAll={handleDeleteAll}
          />
        )}
      </main>

      {/* Privacy & Safety Footer */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/70">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-5 text-xs text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
            <Shield className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            Adults 18+ only · Never used for AI training · Encrypted &amp; deleted
            within 24h
          </span>
          <span>Downloads are labeled AI-edited</span>
        </div>
      </footer>
    </div>
  );
}
