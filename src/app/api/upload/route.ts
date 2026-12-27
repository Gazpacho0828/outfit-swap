import { NextResponse } from "next/server";
import { OutfitSwapError } from "@/lib/errors";
import { sanitizeUploadedImage } from "@/lib/image/processing";
import { moderateGarmentImage, moderatePersonImage } from "@/lib/moderation";
import {
  buildSessionCookieOptions,
  getOrCreateSessionId,
  SESSION_COOKIE_NAME,
} from "@/lib/session";
import { getStorage, maybePurgeExpiredAssets } from "@/lib/storage";
import { createSignedAssetUrl } from "@/lib/storage/crypto";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await maybePurgeExpiredAssets();
    const { sessionId, isNew, cookieValue } = await getOrCreateSessionId();

    const formData = await request.formData();
    const file = formData.get("file");
    const kindRaw = String(formData.get("kind") || "person");
    const kind = kindRaw === "garment" ? "garment" : "person";

    if (!(file instanceof File)) {
      throw new OutfitSwapError("UNSUPPORTED_FILE");
    }

    const arrayBuffer = await file.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuffer);

    // 1. Validate format/size (<=10MB), decode HEIC, strip ALL EXIF/metadata, check sharpness
    const processed = await sanitizeUploadedImage(rawBuffer, {
      checkBlur: kind === "person",
    });

    // 2. Run vision safety moderation BEFORE persisting anything to disk
    if (kind === "person") {
      const check = await moderatePersonImage(processed.buffer, file.name);
      if (!check.allowed) {
        throw new OutfitSwapError(check.reasonCode || "BLOCKED_CONTENT");
      }
    } else {
      const check = await moderateGarmentImage(processed.buffer, file.name);
      if (!check.allowed) {
        throw new OutfitSwapError(check.reasonCode || "BLOCKED_CONTENT");
      }
    }

    // 3. Encrypt at rest in private temporary storage (24h auto-delete TTL)
    const meta = await getStorage().put({
      sessionId,
      kind,
      buffer: processed.buffer,
      contentType: processed.contentType,
      width: processed.width,
      height: processed.height,
    });

    const signed = createSignedAssetUrl(meta.id, sessionId, "view");

    const response = NextResponse.json({
      assetId: meta.id,
      kind: meta.kind,
      url: signed.url,
      urlExpiresAt: signed.expiresAt,
      width: meta.width,
      height: meta.height,
      expiresAt: meta.expiresAt,
      metadataStripped: true,
    });

    if (isNew) {
      response.cookies.set(
        SESSION_COOKIE_NAME,
        cookieValue,
        buildSessionCookieOptions()
      );
    }

    return response;
  } catch (err) {
    if (err instanceof OutfitSwapError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    const fallback = new OutfitSwapError("INVALID_REQUEST");
    return NextResponse.json(fallback.toJSON(), { status: fallback.status });
  }
}
