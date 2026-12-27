import { getServerConfig } from "../config";
import { OutfitSwapError } from "../errors";
import type {
  OutfitGenerationRequest,
  OutfitGenerationResult,
  OutfitProvider,
  ReplaceArea,
} from "./types";

interface FashnRunResponse {
  id?: string;
  error?: string | { name?: string; message?: string } | null;
  message?: string;
}

interface FashnStatusResponse {
  id: string;
  status: "starting" | "in_queue" | "processing" | "completed" | "failed";
  output?: string[];
  error?: { name?: string; message?: string } | null;
}

const PRESERVATION_INSTRUCTIONS =
  "Change ONLY the specified clothing. Strictly preserve the person's face, hair, skin tone, body shape, posture, pose, hands, fingers, and the entire background. Match the original photo's lighting direction, shadows, color temperature, and natural fabric drape.";

function describeReplaceScope(area: ReplaceArea): string {
  switch (area) {
    case "top":
      return "Replace ONLY the upper-body top/shirt/blouse while keeping the existing lower-body bottoms and shoes unchanged.";
    case "bottom":
      return "Replace ONLY the lower-body trousers/pants/skirt while keeping the existing upper-body top unchanged.";
    case "outerwear":
      return "Layer or replace ONLY the outerwear jacket/coat while preserving the clothing underneath where visible.";
    case "full_outfit":
    default:
      return "Replace the full outfit (top and bottom/dress/suit) harmoniously.";
  }
}

function mapFashnRuntimeError(
  name?: string,
  message?: string
): OutfitSwapError {
  const errName = (name || "").toLowerCase();
  const errMsg = (message || "").toLowerCase();

  if (
    errName.includes("contentmoderation") ||
    errMsg.includes("moderation") ||
    errMsg.includes("nsfw") ||
    errMsg.includes("policy")
  ) {
    return new OutfitSwapError("BLOCKED_CONTENT");
  }
  if (
    errName.includes("pose") ||
    errMsg.includes("no person") ||
    errMsg.includes("pose") ||
    errMsg.includes("body not detected")
  ) {
    return new OutfitSwapError("NO_PERSON_DETECTED");
  }
  if (
    errName.includes("ratelimit") ||
    errName.includes("concurrency") ||
    errName.includes("outofcredits")
  ) {
    return new OutfitSwapError("LIMIT_REACHED");
  }
  if (errName.includes("imageload") || errName.includes("inputvalidation")) {
    return new OutfitSwapError("UNSUPPORTED_FILE");
  }
  return new OutfitSwapError("PROVIDER_ERROR");
}

function mapFashnHttpError(status: number, body?: FashnRunResponse): OutfitSwapError {
  const errCode =
    typeof body?.error === "string"
      ? body.error.toLowerCase()
      : (body?.error?.name || "").toLowerCase();

  if (status === 429 || errCode.includes("ratelimit") || errCode.includes("outofcredits")) {
    return new OutfitSwapError("LIMIT_REACHED");
  }
  if (status === 408 || status === 504) {
    return new OutfitSwapError("API_TIMEOUT");
  }
  if (status === 400 && errCode.includes("moderation")) {
    return new OutfitSwapError("BLOCKED_CONTENT");
  }
  return new OutfitSwapError("PROVIDER_ERROR");
}

function decodeBase64DataUri(dataUri: string): Buffer {
  const commaIdx = dataUri.indexOf(",");
  const b64 = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
  return Buffer.from(b64, "base64");
}

/**
 * FASHN AI hosted virtual try-on & fashion editing provider.
 * - Garment photo try-on: `tryon-max` (always-on moderation, no disable flag)
 * - Text-only outfit edits: `edit` (with strict identity/background/lighting preservation prompt)
 * - Privacy: sends base64 data URIs and sets `return_base64: true` so FASHN deletes
 *   temporary inputs immediately after completion and expires outputs within 60 minutes.
 */
export class FashnOutfitProvider implements OutfitProvider {
  public readonly name = "fashn";
  public readonly isMock = false;

  estimateCostUsd(
    request: Pick<OutfitGenerationRequest, "mode" | "garmentImage">
  ): number {
    const base = getServerConfig().fashn.estimatedCostUsd;
    const mode = getServerConfig().fashn.generationMode;
    const resolution = getServerConfig().fashn.resolution;

    // FASHN credit table:
    // tryon-max: fast/balanced 1k-2k = 1 credit; quality 1k-2k = 2 credits
    // edit: fast 1k = 1 credit; balanced 1k / fast 2k = 2 credits; quality 1k / balanced 2k = 3 credits
    const usesTryOnMax = Boolean(request.garmentImage);
    if (usesTryOnMax) {
      const credits = mode === "quality" ? 2 : 1;
      return Number((base * credits).toFixed(4));
    }
    let credits = 1;
    if (mode === "balanced" && resolution === "1k") credits = 2;
    else if (mode === "balanced" && resolution === "2k") credits = 3;
    else if (mode === "quality") credits = resolution === "2k" ? 4 : 3;
    else if (mode === "fast" && resolution === "2k") credits = 2;
    return Number((base * credits).toFixed(4));
  }

  async generate(
    request: OutfitGenerationRequest
  ): Promise<OutfitGenerationResult> {
    const cfg = getServerConfig().fashn;
    if (!cfg.apiKey) {
      throw new OutfitSwapError(
        "PROVIDER_ERROR",
        "FASHN_API_KEY is not configured on the server. Set OUTFIT_PROVIDER=mock for local testing or add FASHN_API_KEY in your environment."
      );
    }

    const startedAt = Date.now();
    const seed = request.seed ?? Math.floor(Math.random() * 2_000_000_000);
    const personDataUri = `data:${request.personContentType};base64,${request.personImage.toString(
      "base64"
    )}`;

    const hasGarmentReference = Boolean(
      request.garmentImage || request.garmentImageUrl
    );
    const modelName = hasGarmentReference ? "tryon-max" : "edit";

    let inputs: Record<string, unknown>;
    if (hasGarmentReference) {
      const productImage = request.garmentImage
        ? `data:${request.garmentContentType || "image/jpeg"};base64,${request.garmentImage.toString(
            "base64"
          )}`
        : request.garmentImageUrl;

      const stylingNote = [
        describeReplaceScope(request.replaceArea),
        request.prompt?.trim(),
        PRESERVATION_INSTRUCTIONS,
      ]
        .filter(Boolean)
        .join(" ");

      inputs = {
        model_image: personDataUri,
        product_image: productImage,
        prompt: stylingNote,
        resolution: cfg.resolution,
        generation_mode: cfg.generationMode,
        seed,
        num_images: 1,
        output_format: "jpeg",
        return_base64: true,
      };
    } else {
      const outfitText = (request.prompt || request.outfitLabel).trim();
      const editPrompt = `${describeReplaceScope(
        request.replaceArea
      )} Dress the person in: ${outfitText}. ${PRESERVATION_INSTRUCTIONS}`;

      inputs = {
        image: personDataUri,
        prompt: editPrompt,
        resolution: cfg.resolution,
        generation_mode: cfg.generationMode,
        seed,
        num_images: 1,
        output_format: "jpeg",
        return_base64: true,
      };
    }

    const deadline = startedAt + cfg.timeoutMs;

    let runRes: Response;
    try {
      runRes = await fetch(`${cfg.baseUrl}/run`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model_name: modelName,
          inputs,
        }),
        signal: AbortSignal.timeout(Math.min(20000, cfg.timeoutMs)),
      });
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        throw new OutfitSwapError("API_TIMEOUT");
      }
      throw new OutfitSwapError("PROVIDER_ERROR");
    }

    const runBody = (await runRes.json().catch(() => ({}))) as FashnRunResponse;
    if (!runRes.ok || !runBody.id) {
      throw mapFashnHttpError(runRes.status, runBody);
    }

    const predictionId = runBody.id;

    // Poll /v1/status/{id} until completed, failed, or deadline reached
    let pollDelayMs = 1500;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, pollDelayMs));
      pollDelayMs = Math.min(3500, Math.round(pollDelayMs * 1.2));

      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) {
        throw new OutfitSwapError("API_TIMEOUT");
      }

      let statusRes: Response;
      try {
        statusRes = await fetch(`${cfg.baseUrl}/status/${predictionId}`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          signal: AbortSignal.timeout(Math.min(10000, remainingMs)),
        });
      } catch (err) {
        if (err instanceof Error && err.name === "TimeoutError") {
          throw new OutfitSwapError("API_TIMEOUT");
        }
        throw new OutfitSwapError("PROVIDER_ERROR");
      }

      if (!statusRes.ok) {
        throw mapFashnHttpError(statusRes.status);
      }

      const statusBody = (await statusRes.json()) as FashnStatusResponse;
      if (statusBody.status === "failed") {
        throw mapFashnRuntimeError(
          statusBody.error?.name,
          statusBody.error?.message
        );
      }

      if (statusBody.status === "completed") {
        const firstOutput = statusBody.output?.[0];
        if (!firstOutput) {
          throw new OutfitSwapError("PROVIDER_ERROR");
        }

        let imageBuffer: Buffer;
        if (firstOutput.startsWith("data:")) {
          imageBuffer = decodeBase64DataUri(firstOutput);
        } else {
          // Fallback if provider returns a CDN URL instead of base64
          const imgRes = await fetch(firstOutput, {
            signal: AbortSignal.timeout(15000),
          });
          if (!imgRes.ok) {
            throw new OutfitSwapError("PROVIDER_ERROR");
          }
          imageBuffer = Buffer.from(await imgRes.arrayBuffer());
        }

        return {
          imageBuffer,
          provider: this.name,
          modelUsed: modelName,
          costUsd: this.estimateCostUsd(request),
          seedUsed: seed,
          latencyMs: Date.now() - startedAt,
        };
      }
    }

    throw new OutfitSwapError("API_TIMEOUT");
  }
}
