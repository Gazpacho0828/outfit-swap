import { NextResponse } from "next/server";
import { z } from "zod";
import { OutfitSwapError } from "@/lib/errors";
import { stripImageMetadata } from "@/lib/image/processing";
import { quotaTracker } from "@/lib/limits/quota";
import { moderateGeneratedOutput, moderateTextPrompt } from "@/lib/moderation";
import { getPresetById } from "@/lib/presets/catalog";
import { getOutfitProvider } from "@/lib/providers";
import { getExistingSessionId } from "@/lib/session";
import { getStorage, maybePurgeExpiredAssets } from "@/lib/storage";
import { createSignedAssetUrl } from "@/lib/storage/crypto";

export const runtime = "nodejs";

const GenerateRequestSchema = z.object({
  personAssetId: z.string().min(16).max(64),
  consentConfirmed: z.boolean(),
  mode: z.enum(["preset", "garment_upload", "text_prompt"]),
  replaceArea: z.enum(["top", "bottom", "full_outfit", "outerwear"]),
  presetId: z.string().optional(),
  garmentAssetId: z.string().min(16).max(64).optional(),
  textPrompt: z.string().max(300).optional(),
  seed: z.number().int().min(0).max(2_147_483_647).optional(),
});

export async function POST(request: Request) {
  try {
    await maybePurgeExpiredAssets();
    const sessionId = await getExistingSessionId();
    if (!sessionId) {
      throw new OutfitSwapError("UNAUTHORIZED");
    }

    const body = await request.json().catch(() => null);
    const parsed = GenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new OutfitSwapError("INVALID_REQUEST");
    }

    const input = parsed.data;

    // 1. Server-side enforcement of permission & 18+ consent checkbox
    if (!input.consentConfirmed) {
      throw new OutfitSwapError("CONSENT_REQUIRED");
    }

    // 2. Load & verify ownership of the encrypted original person photo
    const storage = getStorage();
    const personAsset = await storage.get(input.personAssetId);
    if (!personAsset || personAsset.meta.kind !== "person") {
      throw new OutfitSwapError("ASSET_NOT_FOUND");
    }
    if (personAsset.meta.sessionId !== sessionId) {
      throw new OutfitSwapError("UNAUTHORIZED");
    }

    // 3. Resolve & moderate outfit input (preset, garment upload, or text description)
    let garmentBuffer: Buffer | undefined;
    let garmentContentType: string | undefined;
    let resolvedPrompt: string | undefined;
    let outfitLabel = "Custom Outfit";
    let previewColors: { primary: string; secondary: string } | undefined;

    if (input.mode === "preset") {
      const preset = input.presetId ? getPresetById(input.presetId) : undefined;
      if (!preset) {
        throw new OutfitSwapError("INVALID_REQUEST", "Please choose a valid outfit preset.");
      }
      resolvedPrompt = preset.prompt;
      outfitLabel = preset.name;
      previewColors = {
        primary: preset.palette.primary,
        secondary: preset.palette.secondary,
      };
    } else if (input.mode === "garment_upload") {
      if (!input.garmentAssetId) {
        throw new OutfitSwapError(
          "INVALID_REQUEST",
          "Please upload a garment photo first."
        );
      }
      const garmentAsset = await storage.get(input.garmentAssetId);
      if (!garmentAsset || garmentAsset.meta.kind !== "garment") {
        throw new OutfitSwapError("ASSET_NOT_FOUND");
      }
      if (garmentAsset.meta.sessionId !== sessionId) {
        throw new OutfitSwapError("UNAUTHORIZED");
      }
      garmentBuffer = garmentAsset.buffer;
      garmentContentType = garmentAsset.meta.contentType;
      outfitLabel = "Uploaded Garment";
      if (input.textPrompt?.trim()) {
        const textCheck = moderateTextPrompt(input.textPrompt);
        if (!textCheck.allowed) {
          throw new OutfitSwapError(textCheck.reasonCode || "BLOCKED_CONTENT");
        }
        resolvedPrompt = input.textPrompt.trim();
      }
    } else {
      const prompt = (input.textPrompt || "").trim();
      if (prompt.length < 3) {
        throw new OutfitSwapError(
          "INVALID_REQUEST",
          "Please describe the outfit you'd like to try on (e.g. \"navy double-breasted suit, white shirt\")."
        );
      }
      const textCheck = moderateTextPrompt(prompt);
      if (!textCheck.allowed) {
        throw new OutfitSwapError(textCheck.reasonCode || "BLOCKED_CONTENT");
      }
      resolvedPrompt = prompt;
      outfitLabel = prompt.length > 42 ? `${prompt.slice(0, 39)}...` : prompt;
    }

    // 4. Check per-user rate limit & daily spending cap WITHOUT consuming quota yet.
    //    Failed or blocked generations will NOT count toward the user's limit.
    const provider = getOutfitProvider();
    const estimatedCostUsd = provider.estimateCostUsd({
      mode: input.mode,
      garmentImage: garmentBuffer,
    });
    quotaTracker.checkAllowance(sessionId, estimatedCostUsd);

    // 5. Call swappable OutfitProvider (FASHN or Mock)
    const generated = await provider.generate({
      personImage: personAsset.buffer,
      personContentType: personAsset.meta.contentType,
      mode: input.mode,
      replaceArea: input.replaceArea,
      garmentImage: garmentBuffer,
      garmentContentType,
      prompt: resolvedPrompt,
      outfitLabel,
      previewColors,
      seed: input.seed,
    });

    // 6. Strip any provider metadata and run post-generation moderation BEFORE saving
    const cleaned = await stripImageMetadata(generated.imageBuffer);
    const outputSafety = await moderateGeneratedOutput(cleaned.buffer);
    if (!outputSafety.allowed) {
      throw new OutfitSwapError(outputSafety.reasonCode || "BLOCKED_CONTENT");
    }

    // 7. Encrypt result at rest with 24h auto-deletion TTL
    const storedResult = await storage.put({
      sessionId,
      kind: "result",
      buffer: cleaned.buffer,
      contentType: "image/jpeg",
      width: cleaned.width,
      height: cleaned.height,
    });

    // 8. Commit usage ONLY after full success + safety approval
    quotaTracker.recordSuccess(sessionId, generated.costUsd);

    const viewUrl = createSignedAssetUrl(storedResult.id, sessionId, "view");
    const downloadUrl = createSignedAssetUrl(
      storedResult.id,
      sessionId,
      "download"
    );
    const quota = quotaTracker.getStatus(sessionId, estimatedCostUsd);

    return NextResponse.json({
      lookId: storedResult.id,
      url: viewUrl.url,
      downloadUrl: downloadUrl.url,
      expiresAt: storedResult.expiresAt,
      outfitLabel,
      replaceArea: input.replaceArea,
      mode: input.mode,
      provider: generated.provider,
      modelUsed: generated.modelUsed,
      isMock: provider.isMock,
      seedUsed: generated.seedUsed,
      latencyMs: generated.latencyMs,
      quota,
    });
  } catch (err) {
    if (err instanceof OutfitSwapError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    const fallback = new OutfitSwapError("PROVIDER_ERROR");
    return NextResponse.json(fallback.toJSON(), { status: fallback.status });
  }
}
