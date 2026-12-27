import { NextResponse } from "next/server";
import { OUTFIT_PRESETS, PRESET_CATEGORIES } from "@/lib/presets/catalog";

export async function GET() {
  return NextResponse.json({
    categories: PRESET_CATEGORIES,
    presets: OUTFIT_PRESETS,
  });
}
