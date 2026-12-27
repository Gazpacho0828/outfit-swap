export type ReplaceArea = "top" | "bottom" | "full_outfit" | "outerwear";

export type OutfitMode = "preset" | "garment_upload" | "text_prompt";

export interface OutfitGenerationRequest {
  personImage: Buffer;
  personContentType: string;
  mode: OutfitMode;
  replaceArea: ReplaceArea;
  /** Uploaded garment photo buffer (when mode === "garment_upload") */
  garmentImage?: Buffer;
  garmentContentType?: string;
  /** Optional hosted garment reference URL (for presets with real garment photography) */
  garmentImageUrl?: string;
  /** Natural-language outfit description (for text_prompt or preset styling guidance) */
  prompt?: string;
  /** Display label of selected preset/outfit for mock rendering & UI history */
  outfitLabel: string;
  /** Primary & accent hex colors for mock preview rendering */
  previewColors?: { primary: string; secondary: string };
  /** Optional seed for regeneration variations */
  seed?: number;
}

export interface OutfitGenerationResult {
  imageBuffer: Buffer;
  provider: string;
  modelUsed: string;
  costUsd: number;
  seedUsed: number;
  latencyMs: number;
}

/**
 * Single swappable provider interface.
 * Implement this interface to add or switch providers (e.g. FASHN, Gemini, OpenAI)
 * without changing any route handler or UI code.
 */
export interface OutfitProvider {
  readonly name: string;
  readonly isMock: boolean;
  estimateCostUsd(request: Pick<OutfitGenerationRequest, "mode" | "garmentImage">): number;
  generate(request: OutfitGenerationRequest): Promise<OutfitGenerationResult>;
}
