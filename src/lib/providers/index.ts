import { getServerConfig, type OutfitProviderName } from "../config";
import { FashnOutfitProvider } from "./fashn";
import { MockOutfitProvider } from "./mock";
import type { OutfitProvider } from "./types";

let overrideProvider: OutfitProvider | null = null;

/**
 * Single service entry point for outfit generation.
 * Swap providers globally via OUTFIT_PROVIDER env var or register a new
 * OutfitProvider implementation here.
 */
export function getOutfitProvider(
  explicitName?: OutfitProviderName
): OutfitProvider {
  if (overrideProvider && !explicitName) {
    return overrideProvider;
  }
  const name = explicitName || getServerConfig().outfitProvider;
  switch (name) {
    case "fashn":
      return new FashnOutfitProvider();
    case "mock":
    default:
      return new MockOutfitProvider();
  }
}

export function setOutfitProviderForTesting(
  provider: OutfitProvider | null
): void {
  overrideProvider = provider;
}

export type {
  OutfitGenerationRequest,
  OutfitGenerationResult,
  OutfitMode,
  OutfitProvider,
  ReplaceArea,
} from "./types";
