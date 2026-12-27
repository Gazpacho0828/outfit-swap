import crypto from "crypto";
import path from "path";

export type OutfitProviderName = "mock" | "fashn";
export type VisionModerationProviderName = "heuristic" | "gemini" | "openai";

const DEV_FALLBACK_ENC_KEY = crypto
  .createHash("sha256")
  .update("outfit-swap-local-dev-encryption-key-change-in-production")
  .digest("hex");

const DEV_FALLBACK_SIGN_SECRET = crypto
  .createHash("sha256")
  .update("outfit-swap-local-dev-signing-secret-change-in-production")
  .digest("hex");

function parseNumber(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function getServerConfig() {
  const providerRaw = (process.env.OUTFIT_PROVIDER || "mock").toLowerCase();
  const outfitProvider: OutfitProviderName =
    providerRaw === "fashn" ? "fashn" : "mock";

  const visionRaw = (
    process.env.VISION_MODERATION_PROVIDER || "heuristic"
  ).toLowerCase();
  const visionModerationProvider: VisionModerationProviderName =
    visionRaw === "gemini" || visionRaw === "openai" ? visionRaw : "heuristic";

  const retentionHours = Math.min(
    24,
    Math.max(1, parseNumber(process.env.RETENTION_TTL_HOURS, 24))
  );

  const storageDir = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.PRIVATE_STORAGE_DIR || ".private-storage"
  );

  const encryptionKeyHex =
    process.env.STORAGE_ENCRYPTION_KEY &&
    /^[0-9a-fA-F]{64}$/.test(process.env.STORAGE_ENCRYPTION_KEY)
      ? process.env.STORAGE_ENCRYPTION_KEY
      : DEV_FALLBACK_ENC_KEY;

  const signedUrlSecret =
    process.env.SIGNED_URL_SECRET && process.env.SIGNED_URL_SECRET.length >= 32
      ? process.env.SIGNED_URL_SECRET
      : DEV_FALLBACK_SIGN_SECRET;

  return {
    outfitProvider,
    visionModerationProvider,
    fashn: {
      apiKey: process.env.FASHN_API_KEY || "",
      baseUrl: (
        process.env.FASHN_API_BASE_URL || "https://api.fashn.ai/v1"
      ).replace(/\/$/, ""),
      generationMode: (process.env.FASHN_GENERATION_MODE || "balanced") as
        | "fast"
        | "balanced"
        | "quality",
      resolution: (process.env.FASHN_RESOLUTION || "1k") as "1k" | "2k",
      timeoutMs: parseNumber(process.env.FASHN_TIMEOUT_MS, 60000),
      estimatedCostUsd: parseNumber(
        process.env.FASHN_ESTIMATED_COST_USD,
        0.075
      ),
    },
    vision: {
      geminiApiKey: process.env.GEMINI_API_KEY || "",
      geminiModel: process.env.GEMINI_MODERATION_MODEL || "gemini-2.5-flash",
      openaiApiKey: process.env.OPENAI_API_KEY || "",
      openaiModel: process.env.OPENAI_MODERATION_MODEL || "gpt-4.1-mini",
    },
    storage: {
      dir: storageDir,
      encryptionKeyHex,
      signedUrlSecret,
      signedUrlTtlSeconds: Math.max(
        60,
        parseNumber(process.env.SIGNED_URL_TTL_SECONDS, 900)
      ),
      retentionTtlMs: retentionHours * 60 * 60 * 1000,
    },
    limits: {
      maxUploadBytes: 10 * 1024 * 1024, // 10 MB
      maxGenerationsPerWindow: Math.max(
        1,
        parseNumber(process.env.RATE_LIMIT_MAX_GENERATIONS, 10)
      ),
      windowMs:
        Math.max(1, parseNumber(process.env.RATE_LIMIT_WINDOW_MINUTES, 60)) *
        60 *
        1000,
      dailySpendCapUsd: parseNumber(process.env.DAILY_SPEND_CAP_USD, 25),
    },
    mock: {
      delayMs: parseNumber(process.env.MOCK_GENERATION_DELAY_MS, 1200),
    },
  };
}
