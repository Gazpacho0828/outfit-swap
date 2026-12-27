import { NextResponse } from "next/server";
import { getServerConfig } from "@/lib/config";
import { quotaTracker } from "@/lib/limits/quota";
import { getOutfitProvider } from "@/lib/providers";
import {
  buildSessionCookieOptions,
  getExistingSessionId,
  getOrCreateSessionId,
  SESSION_COOKIE_NAME,
} from "@/lib/session";
import { getStorage, maybePurgeExpiredAssets } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET() {
  await maybePurgeExpiredAssets();
  const { sessionId, isNew, cookieValue } = await getOrCreateSessionId();
  const cfg = getServerConfig();
  const provider = getOutfitProvider();
  const quota = quotaTracker.getStatus(
    sessionId,
    provider.estimateCostUsd({ mode: "preset" })
  );

  const response = NextResponse.json({
    provider: provider.name,
    isMock: provider.isMock,
    retentionHours: Math.round(cfg.storage.retentionTtlMs / (60 * 60 * 1000)),
    maxUploadMb: Math.round(cfg.limits.maxUploadBytes / (1024 * 1024)),
    quota,
  });

  if (isNew) {
    response.cookies.set(
      SESSION_COOKIE_NAME,
      cookieValue,
      buildSessionCookieOptions()
    );
  }
  return response;
}

/**
 * "Delete now" — immediately purges every encrypted original, garment upload,
 * and generated result associated with the user's session.
 */
export async function DELETE() {
  const sessionId = await getExistingSessionId();
  let deletedCount = 0;
  if (sessionId) {
    deletedCount = await getStorage().deleteBySession(sessionId);
  }

  const response = NextResponse.json({
    deleted: true,
    deletedCount,
    message: "All uploaded photos and generated outfits have been permanently deleted.",
  });

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...buildSessionCookieOptions(),
    maxAge: 0,
  });

  return response;
}
