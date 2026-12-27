import type { ReplaceArea } from "../providers/types";

export type PresetCategory =
  | "business"
  | "casual"
  | "formal"
  | "streetwear"
  | "seasonal"
  | "outerwear";

export interface OutfitPreset {
  id: string;
  name: string;
  category: PresetCategory;
  defaultReplaceArea: ReplaceArea;
  prompt: string;
  subtitle: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
  };
  silhouette: "suit" | "blazer" | "shirt" | "knit" | "dress" | "hoodie" | "coat" | "jacket";
}

export const PRESET_CATEGORIES: Array<{ id: PresetCategory; label: string }> = [
  { id: "business", label: "Business" },
  { id: "casual", label: "Casual" },
  { id: "formal", label: "Formal" },
  { id: "streetwear", label: "Streetwear" },
  { id: "seasonal", label: "Seasonal" },
  { id: "outerwear", label: "Outerwear" },
];

/**
 * Curated adult fashion presets across all 6 requested categories.
 * Strictly excludes police, military, medical, or official uniforms, as well as
 * swimwear, lingerie, or sheer attire.
 */
export const OUTFIT_PRESETS: OutfitPreset[] = [
  // Business
  {
    id: "biz-navy-suit",
    name: "Navy Double-Breasted Suit",
    category: "business",
    defaultReplaceArea: "full_outfit",
    subtitle: "Crisp white shirt · tailored wool",
    prompt:
      "tailored navy double-breasted wool suit with a crisp white dress shirt and clean modern fit",
    palette: { primary: "#1E2A3A", secondary: "#F4F4F0", accent: "#3B4F6B" },
    silhouette: "suit",
  },
  {
    id: "biz-camel-blazer",
    name: "Camel Blazer & Ivory Knit",
    category: "business",
    defaultReplaceArea: "top",
    subtitle: "Structured lapel · soft cashmere",
    prompt:
      "structured camel wool single-breasted blazer layered over a fine-gauge ivory crewneck knit",
    palette: { primary: "#B08968", secondary: "#F5F1EA", accent: "#7F5539" },
    silhouette: "blazer",
  },
  {
    id: "biz-charcoal-trousers",
    name: "Charcoal Pleated Trousers",
    category: "business",
    defaultReplaceArea: "bottom",
    subtitle: "High-waisted · virgin wool drape",
    prompt:
      "tailored charcoal grey pleated wool trousers with clean drape and refined waistband",
    palette: { primary: "#333538", secondary: "#52555A", accent: "#1F2124" },
    silhouette: "suit",
  },

  // Casual
  {
    id: "cas-linen-shirt",
    name: "Relaxed White Linen Shirt",
    category: "casual",
    defaultReplaceArea: "top",
    subtitle: "Breathable weave · effortless drape",
    prompt:
      "relaxed-fit crisp white linen button-down shirt with softly rolled cuffs and natural texture",
    palette: { primary: "#E9E5DD", secondary: "#D5CEC2", accent: "#8C8275" },
    silhouette: "shirt",
  },
  {
    id: "cas-oatmeal-merino",
    name: "Oatmeal Merino Knit & Denim",
    category: "casual",
    defaultReplaceArea: "full_outfit",
    subtitle: "Soft rib trim · straight indigo jeans",
    prompt:
      "relaxed oatmeal merino wool crewneck sweater paired with clean dark indigo straight-leg denim jeans",
    palette: { primary: "#CFC4B2", secondary: "#2B3D54", accent: "#8D7F6B" },
    silhouette: "knit",
  },
  {
    id: "cas-olive-chinos",
    name: "Sage Twill Chinos",
    category: "casual",
    defaultReplaceArea: "bottom",
    subtitle: "Brushed cotton · tailored leg",
    prompt:
      "tailored sage olive brushed cotton twill chinos with a clean modern straight leg",
    palette: { primary: "#556352", secondary: "#768572", accent: "#394437" },
    silhouette: "shirt",
  },

  // Formal
  {
    id: "for-midnight-tux",
    name: "Midnight Satin-Lapel Tuxedo",
    category: "formal",
    defaultReplaceArea: "full_outfit",
    subtitle: "Peak lapel · black-tie tailoring",
    prompt:
      "classic midnight black tuxedo with satin peak lapels, crisp white pleated evening shirt, and tailored tuxedo trousers",
    palette: { primary: "#141519", secondary: "#F8F8F6", accent: "#333742" },
    silhouette: "suit",
  },
  {
    id: "for-emerald-gown",
    name: "Emerald Satin Evening Dress",
    category: "formal",
    defaultReplaceArea: "full_outfit",
    subtitle: "Bias-cut drape · full coverage",
    prompt:
      "elegant deep emerald green silk satin full-length evening dress with modest boat neckline and fluid draped silhouette",
    palette: { primary: "#164A3E", secondary: "#226B5A", accent: "#0E3129" },
    silhouette: "dress",
  },
  {
    id: "for-champagne-midi",
    name: "Champagne Tailored Midi Dress",
    category: "formal",
    defaultReplaceArea: "full_outfit",
    subtitle: "Architectural waist · matte crepe",
    prompt:
      "refined champagne beige matte crepe midi dress with tailored three-quarter sleeves and subtle waist pleating",
    palette: { primary: "#D8C7B2", secondary: "#EFE6D8", accent: "#9C8973" },
    silhouette: "dress",
  },

  // Streetwear
  {
    id: "str-slate-hoodie",
    name: "Heavyweight Washed Slate Hoodie",
    category: "streetwear",
    defaultReplaceArea: "top",
    subtitle: "Drop shoulder · 480gsm cotton",
    prompt:
      "boxy heavyweight washed charcoal slate pullover hoodie in structured cotton fleece with clean minimalist stitching",
    palette: { primary: "#3E4249", secondary: "#5B616B", accent: "#23262B" },
    silhouette: "hoodie",
  },
  {
    id: "str-utility-set",
    name: "Sand Overshirt & Wide Trousers",
    category: "streetwear",
    defaultReplaceArea: "full_outfit",
    subtitle: "Cotton canvas · relaxed proportion",
    prompt:
      "boxy warm sand cotton canvas overshirt layered over a clean white heavyweight tee with wide-leg charcoal trousers",
    palette: { primary: "#C2B097", secondary: "#2C2E33", accent: "#8E7B62" },
    silhouette: "jacket",
  },
  {
    id: "str-ecru-denim",
    name: "Ecru Carpenter Wide Jeans",
    category: "streetwear",
    defaultReplaceArea: "bottom",
    subtitle: "Raw natural cotton · relaxed fit",
    prompt:
      "relaxed wide-leg ecru natural denim jeans with structured drape and clean hem",
    palette: { primary: "#E6DFD3", secondary: "#CFC4B3", accent: "#7E7466" },
    silhouette: "hoodie",
  },

  // Seasonal
  {
    id: "sea-autumn-knit",
    name: "Terracotta Ribbed Turtleneck",
    category: "seasonal",
    defaultReplaceArea: "top",
    subtitle: "Autumn warmth · lofty merino",
    prompt:
      "rich terracotta rust ribbed merino turtleneck sweater with relaxed autumn silhouette",
    palette: { primary: "#9B4D32", secondary: "#C47052", accent: "#6B301C" },
    silhouette: "knit",
  },
  {
    id: "sea-summer-coord",
    name: "Coastal Stone Linen Co-ord",
    category: "seasonal",
    defaultReplaceArea: "full_outfit",
    subtitle: "Summer tailoring · breathable linen",
    prompt:
      "breezy warm stone linen short-sleeve camp-collar shirt paired with matching relaxed drawstring linen trousers",
    palette: { primary: "#D8CFC2", secondary: "#EAE4DA", accent: "#998F81" },
    silhouette: "shirt",
  },
  {
    id: "sea-winter-burgundy",
    name: "Burgundy Cashmere Rollneck",
    category: "seasonal",
    defaultReplaceArea: "top",
    subtitle: "Winter staple · plush knitwear",
    prompt:
      "deep burgundy wine cashmere rollneck sweater with plush knit texture and refined fit",
    palette: { primary: "#5D202F", secondary: "#843447", accent: "#3B111B" },
    silhouette: "knit",
  },

  // Outerwear
  {
    id: "out-sand-trench",
    name: "Sand Double-Breasted Trench",
    category: "outerwear",
    defaultReplaceArea: "outerwear",
    subtitle: "Gabardine · belted storm flap",
    prompt:
      "classic sand beige double-breasted cotton gabardine trench coat with tailored collar and tied waist belt",
    palette: { primary: "#C8B69E", secondary: "#A89378", accent: "#6F5F4B" },
    silhouette: "coat",
  },
  {
    id: "out-espresso-overcoat",
    name: "Espresso Wool Overcoat",
    category: "outerwear",
    defaultReplaceArea: "outerwear",
    subtitle: "Longline silhouette · brushed wool",
    prompt:
      "tailored espresso brown longline brushed wool overcoat with structured shoulders and clean lapel",
    palette: { primary: "#3E2C23", secondary: "#5C4336", accent: "#241812" },
    silhouette: "coat",
  },
  {
    id: "out-leather-jacket",
    name: "Matte Black Leather Jacket",
    category: "outerwear",
    defaultReplaceArea: "outerwear",
    subtitle: "Minimalist collar · supple grain",
    prompt:
      "minimalist matte black full-grain leather blouson jacket with clean zip front and subtle sheen",
    palette: { primary: "#1C1C1E", secondary: "#3A3A3E", accent: "#0E0E10" },
    silhouette: "jacket",
  },
];

export function getPresetById(id: string): OutfitPreset | undefined {
  return OUTFIT_PRESETS.find((p) => p.id === id);
}
