import crypto from "crypto";
import { getServerConfig } from "../config";

const ALGORITHM = "aes-256-gcm";

export function encryptBuffer(
  plaintext: Buffer,
  keyHex?: string
): { ciphertext: Buffer; ivHex: string; authTagHex: string } {
  const key = Buffer.from(
    keyHex || getServerConfig().storage.encryptionKeyHex,
    "hex"
  );
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext,
    ivHex: iv.toString("hex"),
    authTagHex: authTag.toString("hex"),
  };
}

export function decryptBuffer(
  ciphertext: Buffer,
  ivHex: string,
  authTagHex: string,
  keyHex?: string
): Buffer {
  const key = Buffer.from(
    keyHex || getServerConfig().storage.encryptionKeyHex,
    "hex"
  );
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export interface SignedUrlPayload {
  assetId: string;
  sessionId: string;
  exp: number; // unix epoch seconds
  purpose: "view" | "download";
}

function computeSignature(payload: SignedUrlPayload, secret?: string): string {
  const key = secret || getServerConfig().storage.signedUrlSecret;
  const canonical = `${payload.assetId}:${payload.sessionId}:${payload.exp}:${payload.purpose}`;
  return crypto.createHmac("sha256", key).update(canonical).digest("base64url");
}

export function createSignedAssetUrl(
  assetId: string,
  sessionId: string,
  purpose: "view" | "download" = "view",
  ttlSeconds?: number
): { url: string; expiresAt: number } {
  const ttl = ttlSeconds ?? getServerConfig().storage.signedUrlTtlSeconds;
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const sig = computeSignature({ assetId, sessionId, exp, purpose });
  const basePath = purpose === "download" ? `/api/download/${assetId}` : `/api/files/${assetId}`;
  return {
    url: `${basePath}?exp=${exp}&sig=${sig}`,
    expiresAt: exp * 1000,
  };
}

export function verifySignedAssetParams(params: {
  assetId: string;
  sessionId: string;
  exp: string | null;
  sig: string | null;
  purpose: "view" | "download";
  nowSeconds?: number;
}): boolean {
  const { assetId, sessionId, exp, sig, purpose } = params;
  if (!exp || !sig) return false;
  const expNum = Number(exp);
  if (!Number.isInteger(expNum)) return false;

  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (expNum < now) return false;

  const expected = computeSignature({
    assetId,
    sessionId,
    exp: expNum,
    purpose,
  });

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
