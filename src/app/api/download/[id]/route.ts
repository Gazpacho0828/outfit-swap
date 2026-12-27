import { NextResponse } from "next/server";
import { OutfitSwapError } from "@/lib/errors";
import { applyAiEditedDownloadLabel } from "@/lib/image/processing";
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
      purpose: "download",
    });

    if (!validSig) {
      throw new OutfitSwapError("UNAUTHORIZED");
    }

    const asset = await getStorage().get(id);
    if (!asset || asset.meta.kind !== "result") {
      throw new OutfitSwapError("ASSET_NOT_FOUND");
    }
    if (asset.meta.sessionId !== sessionId) {
      throw new OutfitSwapError("UNAUTHORIZED");
    }

    const labeledBuffer = await applyAiEditedDownloadLabel(asset.buffer);

    return new NextResponse(new Uint8Array(labeledBuffer), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(labeledBuffer.byteLength),
        "Content-Disposition": `attachment; filename="outfit-swap-${id.slice(0, 8)}-ai-edited.jpg"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "X-AI-Generated": "true",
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
