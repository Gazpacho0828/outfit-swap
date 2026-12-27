import fs from "fs/promises";
import os from "os";
import path from "path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { OutfitSwapError } from "@/lib/errors";
import {
  applyAiEditedDownloadLabel,
  detectImageFormat,
  sanitizeUploadedImage,
} from "@/lib/image/processing";
import {
  createSignedAssetUrl,
  verifySignedAssetParams,
} from "@/lib/storage/crypto";
import { LocalEncryptedStorage } from "@/lib/storage/local-encrypted";

async function createSharpTestImage(options?: {
  width?: number;
  height?: number;
  blurry?: boolean;
  withExif?: boolean;
}): Promise<Buffer> {
  const width = options?.width ?? 512;
  const height = options?.height ?? 640;

  if (options?.blurry) {
    return sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: 160, g: 155, b: 150 },
      },
    })
      .jpeg({ quality: 90 })
      .toBuffer();
  }

  // Generate high-contrast geometric portrait pattern so Laplacian variance is comfortably sharp
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="#EFECE6"/>
    <circle cx="${width / 2}" cy="130" r="56" fill="#3B2F2F" stroke="#111" stroke-width="4"/>
    <rect x="130" y="210" width="252" height="340" rx="28" fill="#2A4059" stroke="#111" stroke-width="5"/>
    <line x1="150" y1="260" x2="360" y2="260" stroke="#FFF" stroke-width="4"/>
    <line x1="150" y1="310" x2="360" y2="310" stroke="#FFF" stroke-width="4"/>
    <line x1="150" y1="360" x2="360" y2="360" stroke="#FFF" stroke-width="4"/>
    <line x1="256" y1="210" x2="256" y2="550" stroke="#E5E5E5" stroke-width="4"/>
  </svg>`;

  let pipeline = sharp(Buffer.from(svg));
  if (options?.withExif) {
    pipeline = pipeline.withExif({
      IFD0: {
        Make: "TestCameraPhone",
        Model: "PrivacyTestModel",
      },
    });
  }
  return pipeline.jpeg({ quality: 92 }).toBuffer();
}

describe("Upload validation, EXIF stripping, encryption & signed URLs", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("detects JPG, PNG, WebP, and HEIC magic bytes and rejects unsupported files", async () => {
    const jpg = await createSharpTestImage();
    const png = await sharp(jpg).png().toBuffer();
    const webp = await sharp(jpg).webp().toBuffer();
    const fakeHeic = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from("ftypheic"),
      Buffer.alloc(16),
    ]);
    const pdf = Buffer.from("%PDF-1.7 fake document contents");

    expect(detectImageFormat(jpg)).toBe("jpeg");
    expect(detectImageFormat(png)).toBe("png");
    expect(detectImageFormat(webp)).toBe("webp");
    expect(detectImageFormat(fakeHeic)).toBe("heic");
    expect(detectImageFormat(pdf)).toBeNull();
  });

  it("rejects unsupported files and files over 10 MB", async () => {
    const textBuf = Buffer.from("not an image file at all");
    await expect(sanitizeUploadedImage(textBuf)).rejects.toMatchObject({
      code: "UNSUPPORTED_FILE",
    });

    const oversized = Buffer.alloc(10 * 1024 * 1024 + 10);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    await expect(sanitizeUploadedImage(oversized)).rejects.toMatchObject({
      code: "FILE_TOO_LARGE",
    });
  });

  it("strips all EXIF metadata from uploaded photos", async () => {
    const withExif = await createSharpTestImage({ withExif: true });
    const beforeMeta = await sharp(withExif).metadata();
    expect(beforeMeta.exif).toBeDefined();

    const sanitized = await sanitizeUploadedImage(withExif);
    const afterMeta = await sharp(sanitized.buffer).metadata();
    expect(afterMeta.exif).toBeUndefined();
    expect(sanitized.contentType).toBe("image/jpeg");
    expect(sanitized.width).toBe(512);
    expect(sanitized.height).toBe(640);
  });

  it("rejects blurry/flat photos while accepting sharp portraits", async () => {
    const blurry = await createSharpTestImage({ blurry: true });
    await expect(sanitizeUploadedImage(blurry)).rejects.toThrow(OutfitSwapError);
    await expect(sanitizeUploadedImage(blurry)).rejects.toMatchObject({
      code: "BLURRY_PHOTO",
    });

    const crisp = await createSharpTestImage({ blurry: false });
    const result = await sanitizeUploadedImage(crisp);
    expect(result.sharpnessScore).toBeGreaterThan(12);
  });

  it("encrypts stored files at rest, auto-purges expired assets, and supports Delete now", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "outfit-swap-test-"));
    tempDirs.push(dir);
    const storage = new LocalEncryptedStorage({ rootDir: dir });

    const img = await createSharpTestImage();
    const meta = await storage.put({
      sessionId: "session_alpha_12345678",
      kind: "person",
      buffer: img,
      contentType: "image/jpeg",
      width: 512,
      height: 640,
      ttlMs: 1000 * 60 * 60,
    });

    // Verify file on disk is encrypted (not JPEG magic bytes)
    const rawOnDisk = await fs.readFile(path.join(dir, `${meta.id}.enc`));
    expect(rawOnDisk[0] === 0xff && rawOnDisk[1] === 0xd8).toBe(false);

    // Decrypts back to exact original bytes
    const fetched = await storage.get(meta.id);
    expect(fetched?.buffer.equals(img)).toBe(true);

    // Delete now purges all session items
    const deletedCount = await storage.deleteBySession("session_alpha_12345678");
    expect(deletedCount).toBe(1);
    expect(await storage.get(meta.id)).toBeNull();

    // Auto-expiry purges items older than TTL
    const shortMeta = await storage.put({
      sessionId: "session_beta_12345678",
      kind: "result",
      buffer: img,
      contentType: "image/jpeg",
      width: 512,
      height: 640,
      ttlMs: 50,
    });
    const purged = await storage.purgeExpired(Date.now() + 1000);
    expect(purged).toBe(1);
    expect(await storage.get(shortMeta.id)).toBeNull();
  });

  it("validates expiring HMAC signed URLs and rejects expired or tampered links", () => {
    const sessionId = "session_gamma_12345678";
    const assetId = "asset_1234567890abcdef";
    const signed = createSignedAssetUrl(assetId, sessionId, "view", 600);
    const parsed = new URL(signed.url, "http://localhost:3000");

    expect(
      verifySignedAssetParams({
        assetId,
        sessionId,
        exp: parsed.searchParams.get("exp"),
        sig: parsed.searchParams.get("sig"),
        purpose: "view",
      })
    ).toBe(true);

    // Wrong session rejected
    expect(
      verifySignedAssetParams({
        assetId,
        sessionId: "different_session_9999",
        exp: parsed.searchParams.get("exp"),
        sig: parsed.searchParams.get("sig"),
        purpose: "view",
      })
    ).toBe(false);

    // Expired timestamp rejected
    expect(
      verifySignedAssetParams({
        assetId,
        sessionId,
        exp: parsed.searchParams.get("exp"),
        sig: parsed.searchParams.get("sig"),
        purpose: "view",
        nowSeconds: Math.floor(Date.now() / 1000) + 1200,
      })
    ).toBe(false);
  });

  it("applies the AI-edited label on downloads while keeping EXIF stripped", async () => {
    const img = await createSharpTestImage();
    const labeled = await applyAiEditedDownloadLabel(img);
    const meta = await sharp(labeled).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.exif).toBeUndefined();
    expect(labeled.equals(img)).toBe(false);
  });
});
