import type { OutfitPreset, PresetCategory } from "@/lib/presets/catalog";
import type { OutfitMode, ReplaceArea } from "@/lib/providers/types";

export interface ApiErrorPayload {
  code: string;
  title: string;
  message: string;
  tip?: string;
}

export interface UploadedPhoto {
  assetId: string;
  url: string;
  width: number;
  height: number;
  expiresAt: number;
  fileName: string;
}

export interface GeneratedLook {
  lookId: string;
  url: string;
  downloadUrl: string;
  expiresAt: number;
  outfitLabel: string;
  replaceArea: ReplaceArea;
  mode: OutfitMode;
  presetId?: string;
  garmentAssetId?: string;
  textPrompt?: string;
  provider: string;
  modelUsed: string;
  isMock: boolean;
  seedUsed: number;
  createdAt: number;
}

export interface SessionInfo {
  provider: string;
  isMock: boolean;
  retentionHours: number;
  maxUploadMb: number;
  quota: {
    used: number;
    limit: number;
    remaining: number;
    windowMinutes: number;
    resetAt: number | null;
    dailyBudgetAvailable: boolean;
  };
}

export interface OutfitDraft {
  mode: OutfitMode;
  replaceArea: ReplaceArea;
  category: PresetCategory;
  presetId: string;
  garmentPhoto: UploadedPhoto | null;
  textPrompt: string;
}

export type { OutfitPreset, PresetCategory, OutfitMode, ReplaceArea };
