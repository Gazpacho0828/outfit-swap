import { OutfitSwapApp } from "@/components/OutfitSwapApp";
import { OUTFIT_PRESETS, PRESET_CATEGORIES } from "@/lib/presets/catalog";

export default function HomePage() {
  return (
    <OutfitSwapApp categories={PRESET_CATEGORIES} presets={OUTFIT_PRESETS} />
  );
}
