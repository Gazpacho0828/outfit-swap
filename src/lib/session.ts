import crypto from "crypto";
import { cookies } from "next/headers";
import { getServerConfig } from "./config";

export const SESSION_COOKIE_NAME = "outfit_swap_sid";

function signSessionId(sessionId: string): string {
  const { signedUrlSecret } = getServerConfig().storage;
  const sig = crypto
    .createHmac("sha256", signedUrlSecret)
    .update(`sid:${sessionId}`)
    .digest("base64url");
  return `${sessionId}.${sig}`;
}

export function verifySignedSessionCookie(
  rawValue: string | undefined
): string | null {
  if (!rawValue) return null;
  const parts = rawValue.split(".");
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!/^[a-zA-Z0-9_-]{16,64}$/.test(sessionId)) return null;

  const expected = signSessionId(sessionId).split(".")[1];
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;
  return sessionId;
}

export async function getOrCreateSessionId(): Promise<{
  sessionId: string;
  isNew: boolean;
  cookieValue: string;
}> {
  const store = await cookies();
  const existing = verifySignedSessionCookie(
    store.get(SESSION_COOKIE_NAME)?.value
  );
  if (existing) {
    return {
      sessionId: existing,
      isNew: false,
      cookieValue: signSessionId(existing),
    };
  }
  const sessionId = crypto.randomBytes(18).toString("base64url");
  return {
    sessionId,
    isNew: true,
    cookieValue: signSessionId(sessionId),
  };
}

export async function getExistingSessionId(): Promise<string | null> {
  const store = await cookies();
  return verifySignedSessionCookie(store.get(SESSION_COOKIE_NAME)?.value);
}

export function buildSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24, // 24 hours matches data retention TTL
  };
}
