import sharp, { type OutputInfo } from "sharp";
import { getServerConfig } from "../config";
import { OutfitSwapError } from "../errors";

export type SupportedFormat = "jpeg" | "png" | "webp" | "heic";

export interface ProcessedImage {
  buffer: Buffer;
  contentType: "image/jpeg";
  width: number;
  height: number;
  originalFormat: SupportedFormat;
  sharpnessScore: number;
}

const HEIC_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "mif1",
  "msf1",
]);

/**
 * Inspect magic bytes rather than trusting client-supplied MIME types or extensions.
 */
export function detectImageFormat(buffer: Buffer): SupportedFormat | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  // HEIC / HEIF ISO BMFF container: ....ftyp<brand>
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii").toLowerCase();
    if (HEIC_BRANDS.has(brand)) {
      return "heic";
    }
  }

  return null;
}

/**
 * Decode HEIC using sharp's native libvips support first, falling back to heic-convert.
 */
async function decodeHeicToBuffer(input: Buffer): Promise<Buffer> {
  try {
    return await sharp(input).rotate().jpeg({ quality: 92 }).toBuffer();
  } catch {
    const heicConvertModule = await import("heic-convert");
    const convert = (heicConvertModule.default || heicConvertModule) as (opts: {
      buffer: Buffer;
      format: "JPEG" | "PNG";
      quality?: number;
    }) => Promise<ArrayBuffer | Uint8Array | Buffer>;

    const converted = await convert({
      buffer: input,
      format: "JPEG",
      quality: 0.92,
    });
    return Buffer.isBuffer(converted)
      ? converted
      : Buffer.from(converted instanceof ArrayBuffer ? new Uint8Array(converted) : converted);
  }
}

/**
 * Computes Laplacian variance on a grayscale downsampled version of the image.
 * Lower values indicate blur/out-of-focus photos.
 */
export async function computeSharpnessScore(buffer: Buffer): Promise<number> {
  const { data, info } = await sharp(buffer)
    .grayscale()
    .resize(256, 256, { fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  if (w < 3 || h < 3) return 0;

  let sum = 0;
  let sumSq = 0;
  let count = 0;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const lap =
        4 * data[idx] -
        data[idx - 1] -
        data[idx + 1] -
        data[idx - w] -
        data[idx + w];
      sum += lap;
      sumSq += lap * lap;
      count += 1;
    }
  }

  if (count === 0) return 0;
  const mean = sum / count;
  const variance = sumSq / count - mean * mean;
  return Math.max(0, variance);
}

export const MIN_SHARPNESS_SCORE = 12;
export const MIN_IMAGE_DIMENSION = 256;

/**
 * Validates size & format, decodes HEIC if needed, auto-orients, strips ALL EXIF/XMP/IPTC
 * metadata, caps resolution to 2048px, and returns a clean JPEG plus sharpness metrics.
 */
export async function sanitizeUploadedImage(
  rawBuffer: Buffer,
  options?: { checkBlur?: boolean }
): Promise<ProcessedImage> {
  const { maxUploadBytes } = getServerConfig().limits;
  if (!rawBuffer || rawBuffer.byteLength === 0) {
    throw new OutfitSwapError("UNSUPPORTED_FILE");
  }
  if (rawBuffer.byteLength > maxUploadBytes) {
    throw new OutfitSwapError("FILE_TOO_LARGE");
  }

  const format = detectImageFormat(rawBuffer);
  if (!format) {
    throw new OutfitSwapError("UNSUPPORTED_FILE");
  }

  let workingBuffer = rawBuffer;
  if (format === "heic") {
    try {
      workingBuffer = await decodeHeicToBuffer(rawBuffer);
    } catch {
      throw new OutfitSwapError(
        "UNSUPPORTED_FILE",
        "We couldn't decode this HEIC image. Please try another photo or convert it to JPG."
      );
    }
  }

  let outputBuffer: Buffer;
  let outputInfo: OutputInfo;
  try {
    // Calling .rotate() applies EXIF orientation and sharp omits EXIF/XMP/IPTC by default
    // when withMetadata() is NOT called — guaranteeing full metadata removal.
    const processed = await sharp(workingBuffer, { failOn: "error" })
      .rotate()
      .resize(2048, 2048, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 92, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });

    outputBuffer = processed.data;
    outputInfo = processed.info;
  } catch {
    throw new OutfitSwapError("UNSUPPORTED_FILE");
  }

  if (
    outputInfo.width < MIN_IMAGE_DIMENSION ||
    outputInfo.height < MIN_IMAGE_DIMENSION
  ) {
    throw new OutfitSwapError(
      "BLURRY_PHOTO",
      "This photo is too small for clear clothing detail. Please upload an image at least 256 × 256 pixels."
    );
  }

  const sharpnessScore = await computeSharpnessScore(outputBuffer);
  if (options?.checkBlur !== false && sharpnessScore < MIN_SHARPNESS_SCORE) {
    throw new OutfitSwapError("BLURRY_PHOTO");
  }

  return {
    buffer: outputBuffer,
    contentType: "image/jpeg",
    width: outputInfo.width,
    height: outputInfo.height,
    originalFormat: format,
    sharpnessScore,
  };
}

/**
 * Strips any metadata from provider-returned images and normalizes to clean JPEG.
 */
export async function stripImageMetadata(
  rawBuffer: Buffer
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const { data, info } = await sharp(rawBuffer)
    .rotate()
    .jpeg({ quality: 93, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    width: info.width,
    height: info.height,
  };
}

/**
 * Burns a clear, legible "AI-edited · Outfit Swap" provenance pill onto downloaded images
 * while keeping all personal EXIF metadata stripped.
 */
export async function applyAiEditedDownloadLabel(
  imageBuffer: Buffer
): Promise<Buffer> {
  const meta = await sharp(imageBuffer).metadata();
  const width = meta.width || 1024;
  const height = meta.height || 1024;

  const badgeWidth = Math.min(Math.max(190, Math.round(width * 0.28)), 300);
  const badgeHeight = Math.round(badgeWidth * 0.17);
  const fontSize = Math.max(12, Math.round(badgeHeight * 0.44));
  const margin = Math.max(14, Math.round(Math.min(width, height) * 0.025));

  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect
      x="${width - badgeWidth - margin}"
      y="${height - badgeHeight - margin}"
      width="${badgeWidth}"
      height="${badgeHeight}"
      rx="${Math.round(badgeHeight / 2)}"
      fill="rgba(20, 19, 18, 0.78)"
      stroke="rgba(255, 255, 255, 0.35)"
      stroke-width="1"
    />
    <text
      x="${width - badgeWidth / 2 - margin}"
      y="${height - badgeHeight / 2 - margin + Math.round(fontSize * 0.34)}"
      font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      font-size="${fontSize}"
      font-weight="600"
      letter-spacing="0.4"
      fill="#FAFAF9"
      text-anchor="middle"
    >AI-edited · Outfit Swap</text>
  </svg>`;

  return sharp(imageBuffer)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 94, mozjpeg: true })
    .toBuffer();
}
