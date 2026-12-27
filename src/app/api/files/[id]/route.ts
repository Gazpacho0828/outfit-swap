import { NextResponse } from "next/server";
import { OutfitSwapError } from "@/lib/errors";
import { getExistingSessionId } from "@/lib/session";
import { getStorage } from "@/lib/storage";
import { verifySignedAssetParams } from "@/lib/storage/crypto";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sessionId = await getExistingSessionId();
    if (!sessionId) {
      throw new OutfitSwapError("UNAUTHORIZED");
    }

    const url = new URL(request.url);
    const exp = url.searchParams.get("exp");
    const sig = url.searchParams.get("sig");

    const validSig = verifySignedAssetParams({
      assetId: id,
      sessionId,
      exp,
      sig,
      purpose: "view",
    });

    if (!validSig) {
      throw new OutfitSwapError("UNAUTHORIZED");
    }

    const asset = await getStorage().get(id);
    if (!asset) {
      throw new OutfitSwapError("ASSET_NOT_FOUND");
    }
    if (asset.meta.sessionId !== sessionId) {
      throw new OutfitSwapError("UNAUTHORIZED");
    }

    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        "Content-Type": asset.meta.contentType,
        "Content-Length": String(asset.buffer.byteLength),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof OutfitSwapError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    const fallback = new OutfitSwapError("ASSET_NOT_FOUND");
    return NextResponse.json(fallback.toJSON(), { status: fallback.status });
  }
}
