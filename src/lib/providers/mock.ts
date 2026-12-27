import crypto from "crypto";
import sharp, { type OverlayOptions } from "sharp";
import { getServerConfig } from "../config";
import { OutfitSwapError } from "../errors";
import type {
  OutfitGenerationRequest,
  OutfitGenerationResult,
  OutfitProvider,
  ReplaceArea,
} from "./types";

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function hexFromSeed(input: string): { primary: string; secondary: string } {
  const hash = crypto.createHash("sha256").update(input).digest();
  const palette = [
    { primary: "#1E293B", secondary: "#475569" }, // navy charcoal
    { primary: "#3F3A34", secondary: "#78716C" }, // espresso taupe
    { primary: "#1F3A32", secondary: "#3D6B5E" }, // forest sage
    { primary: "#5B2333", secondary: "#8C3B50" }, // burgundy wine
    { primary: "#7C4A2D", secondary: "#B87D56" }, // camel terracotta
    { primary: "#27272A", secondary: "#52525B" }, // obsidian slate
  ];
  return palette[hash[0] % palette.length];
}

function garmentZoneForArea(
  width: number,
  height: number,
  area: ReplaceArea
): { top: number; height: number; left: number; width: number } {
  // Always preserve top 28% (face/head region) and outer background margins
  const left = Math.round(width * 0.22);
  const w = Math.round(width * 0.56);

  switch (area) {
    case "top":
      return {
        top: Math.round(height * 0.29),
        height: Math.round(height * 0.34),
        left,
        width: w,
      };
    case "bottom":
      return {
        top: Math.round(height * 0.58),
        height: Math.round(height * 0.36),
        left,
        width: w,
      };
    case "outerwear":
      return {
        top: Math.round(height * 0.28),
        height: Math.round(height * 0.44),
        left: Math.round(width * 0.18),
        width: Math.round(width * 0.64),
      };
    case "full_outfit":
    default:
      return {
        top: Math.round(height * 0.29),
        height: Math.round(height * 0.62),
        left,
        width: w,
      };
  }
}

/**
 * Zero-cost Mock OutfitProvider for local development, UI testing, and CI.
 * Preserves the upper portrait and background while rendering a distinct, seeded
 * fabric/silhouette garment overlay over the chosen replacement zone so users can
 * test the full flow (slider, regenerate, 4-look compare, download) at $0 cost.
 */
export class MockOutfitProvider implements OutfitProvider {
  public readonly name = "mock";
  public readonly isMock = true;

  estimateCostUsd(): number {
    return 0;
  }

  async generate(
    request: OutfitGenerationRequest
  ): Promise<OutfitGenerationResult> {
    const startedAt = Date.now();
    const { delayMs } = getServerConfig().mock;

    // Allow deterministic error simulation in Mock Mode for testing error UI & quota non-counting
    const promptLower = (request.prompt || "").toLowerCase();
    if (promptLower.includes("simulate timeout")) {
      if (delayMs > 0) {
        await new Promise((r) => setTimeout(r, Math.min(delayMs, 400)));
      }
      throw new OutfitSwapError("API_TIMEOUT");
    }
    if (promptLower.includes("simulate provider error")) {
      throw new OutfitSwapError("PROVIDER_ERROR");
    }

    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    const seed = request.seed ?? Math.floor(Math.random() * 1_000_000);
    const meta = await sharp(request.personImage).metadata();
    const width = meta.width || 768;
    const height = meta.height || 1024;

    const colors =
      request.previewColors ||
      hexFromSeed(`${request.outfitLabel}:${request.prompt || ""}:${seed}`);
    const zone = garmentZoneForArea(width, height, request.replaceArea);

    // Slight seed-driven lighting variation so "Regenerate" produces a visibly distinct variant
    const opacity = (0.42 + ((seed % 5) * 0.03)).toFixed(2);
    const stripeOffset = (seed % 7) * 6;
    const labelText = escapeXml(
      request.outfitLabel.length > 34
        ? `${request.outfitLabel.slice(0, 31)}...`
        : request.outfitLabel
    );
    const areaLabel = escapeXml(request.replaceArea.replace("_", " ").toUpperCase());

    const overlaySvg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="drape" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${colors.primary}" stop-opacity="${opacity}" />
          <stop offset="50%" stop-color="${colors.secondary}" stop-opacity="${opacity}" />
          <stop offset="100%" stop-color="${colors.primary}" stop-opacity="${opacity}" />
        </linearGradient>
        <pattern id="weave" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(${25 + stripeOffset})">
          <line x1="0" y1="0" x2="0" y2="16" stroke="rgba(255,255,255,0.12)" stroke-width="1.5" />
        </pattern>
        <filter id="softEdge" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      <!-- Stylized garment drape preview preserving face/head and background -->
      <rect
        x="${zone.left}"
        y="${zone.top}"
        width="${zone.width}"
        height="${zone.height}"
        rx="${Math.round(zone.width * 0.14)}"
        fill="url(#drape)"
        filter="url(#softEdge)"
      />
      <rect
        x="${zone.left + 8}"
        y="${zone.top + 8}"
        width="${Math.max(10, zone.width - 16)}"
        height="${Math.max(10, zone.height - 16)}"
        rx="${Math.round(zone.width * 0.12)}"
        fill="url(#weave)"
        stroke="rgba(255,255,255,0.22)"
        stroke-width="1.5"
      />

      <!-- Subtle top-left studio mock badge -->
      <rect x="16" y="16" width="${Math.min(width - 32, 268)}" height="44" rx="10" fill="rgba(24,23,21,0.72)" />
      <text x="30" y="34" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="1.2" fill="#E7E5E4">MOCK TRY-ON · ${areaLabel}</text>
      <text x="30" y="51" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="500" fill="#FAFAF9">${labelText}</text>
    </svg>`;

    const composites: OverlayOptions[] = [
      { input: Buffer.from(overlaySvg), top: 0, left: 0 },
    ];

    // If user uploaded a custom garment photo, also composite a subtle swatch inset in the mock preview
    if (request.garmentImage) {
      const thumbSize = Math.max(64, Math.min(112, Math.round(width * 0.15)));
      const garmentThumb = await sharp(request.garmentImage)
        .resize(thumbSize, thumbSize, { fit: "cover" })
        .jpeg({ quality: 88 })
        .toBuffer();

      composites.push({
        input: garmentThumb,
        top: 16,
        left: Math.max(16, width - thumbSize - 16),
      });
    }

    const outputBuffer = await sharp(request.personImage)
      .composite(composites)
      .jpeg({ quality: 92, mozjpeg: true })
      .toBuffer();

    return {
      imageBuffer: outputBuffer,
      provider: this.name,
      modelUsed: "mock-tryon-preview",
      costUsd: 0,
      seedUsed: seed,
      latencyMs: Date.now() - startedAt,
    };
  }
}
