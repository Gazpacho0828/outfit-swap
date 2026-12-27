# Outfit Swap

A mobile-friendly, privacy-first web app built with **Next.js, TypeScript, and Tailwind CSS** that lets adults upload a photo and preview different outfits via a swappable hosted virtual try-on service (**FASHN AI API** + zero-cost **Mock Mode**).

---

## Features

- **5-Step Mobile-First Flow**
  1. **Upload**: Drag-and-drop, file picker, or phone camera capture (`JPG`, `PNG`, `WebP`, `HEIC` up to 10 MB) with framing/lighting tips.
  2. **18+ & Permission Confirmation**: Mandatory checkbox enforced both in UI and server API (`CONSENT_REQUIRED`).
  3. **Choose an Outfit**:
     - Curated uniform-free preset gallery across 6 categories (*Business, Casual, Formal, Streetwear, Seasonal, Outerwear*)
     - Upload a photo of any garment
     - Describe an outfit in text (e.g. *"navy double-breasted suit, white shirt"*)
     - Choose what to replace: **Top**, **Bottom**, **Full outfit**, or **Outerwear**
  4. **Generate**: Live progress stages and friendly error messages for all edge cases (*no person detected, multiple people, blurry photo, unsupported file, blocked content, API timeout, limit reached*).
  5. **Review Studio**: Interactive touch/keyboard **Before/After slider**, **Regenerate**, **Try another outfit**, **AI-edited labeled download**, **Side-by-side comparison of up to 4 looks**, and **"Delete now"**.

- **Safety & Privacy by Design**
  - **Hosted provider moderation**: Integrates **FASHN AI** (`tryon-max` for garment photos, `edit` for text descriptions) with built-in server-side moderation and zero model training on customer content. Sends base64 inputs and sets `return_base64: true` so temporary inputs clear upon completion and FASHN outputs expire within 60 minutes.
  - **Multi-layer application moderation**:
    - Deterministic prompt filtering blocks nudity, clothing removal/undressing, lingerie, swimwear, sheer/sexualized clothing, minor references, and police/military/medical/official uniforms.
    - Pluggable vision safety screening (`VISION_MODERATION_PROVIDER=gemini|openai|heuristic`) checks uploaded person photos (1 person, apparent 18+ age, blur, prohibited content), garment photos, and generated outputs before returning any image.
  - **Metadata stripping & encryption**: Strips all EXIF/GPS/camera metadata via `sharp` on upload, encrypts files at rest with **AES-256-GCM** in private temporary storage, and serves them exclusively through short-lived **HMAC-SHA256 expiring signed URLs**.
  - **24-hour auto-deletion + instant purge**: Automatic 24-hour TTL expiry and cleanup sweep, plus a prominent **"Delete now"** button (`DELETE /api/session`).
  - **AI-edited download label**: Every downloaded image is stamped server-side with a legible `AI-edited · Outfit Swap` badge.
  - **Fair quotas & spend protection**: Per-user rolling-window rate limiting and a configurable global `DAILY_SPEND_CAP_USD`. Failed, timed-out, or blocked generations **never** count toward the user's limit or daily spend.

---

## Quick Start (Mock Mode — \$0 API Cost)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). By default, `.env.example` sets `OUTFIT_PROVIDER=mock` and `VISION_MODERATION_PROVIDER=heuristic` so you can test the entire app without API keys or charges.

### Testing Error Paths in Mock Mode

- **Blocked text prompt**: Enter e.g. `"police uniform"`, `"red bikini"`, or `"remove shirt"`.
- **Simulated API timeout** (verifies friendly error + quota not incremented): Enter `"simulate timeout"` in the Describe tab.
- **Person/age/blur vision errors** (in `heuristic` mode): Upload an image named with `no-person`, `multiple`, `minor`, `blurry`, or `blocked` in the filename, or upload a blank/out-of-focus image to trigger real Laplacian blur detection.

---

## Connecting Live FASHN AI + Vision Moderation

1. Generate strong 32-byte hex secrets for encryption and URL signing:
   ```bash
   openssl rand -hex 32   # STORAGE_ENCRYPTION_KEY
   openssl rand -hex 32   # SIGNED_URL_SECRET
   ```
2. Update `.env.local`:
   ```env
   OUTFIT_PROVIDER=fashn
   FASHN_API_KEY=your_fashn_api_key
   FASHN_GENERATION_MODE=balanced
   FASHN_RESOLUTION=1k
   FASHN_ESTIMATED_COST_USD=0.075

   # Enable live vision screening for person count, 18+ age gate, and prohibited garments
   VISION_MODERATION_PROVIDER=gemini   # or "openai"
   GEMINI_API_KEY=your_paid_gemini_api_key
   # OPENAI_API_KEY=your_openai_api_key

   DAILY_SPEND_CAP_USD=25.00
   RATE_LIMIT_MAX_GENERATIONS=10
   RATE_LIMIT_WINDOW_MINUTES=60
   ```
   > **Privacy note**: If using `VISION_MODERATION_PROVIDER=gemini`, ensure you use a Paid Tier Gemini API key (or Vertex AI) so images are not used for model training.

---

## Swapping the Generation Provider

All image generation lives behind a single service interface:

- Interface: [`src/lib/providers/types.ts`](src/lib/providers/types.ts) (`OutfitProvider`)
- Registry: [`src/lib/providers/index.ts`](src/lib/providers/index.ts) (`getOutfitProvider()`)
- Implementations: [`src/lib/providers/fashn.ts`](src/lib/providers/fashn.ts), [`src/lib/providers/mock.ts`](src/lib/providers/mock.ts)

To swap to another hosted provider (e.g. Google Gemini Nano Banana 3 or OpenAI GPT-Image-2.6), implement `OutfitProvider` in a new file under `src/lib/providers/` and register it in `src/lib/providers/index.ts`—no API routes or UI components need to change.

---

## Running Tests & Checks

```bash
npm test          # Vitest suite (upload/EXIF/encryption, moderation, generation & quotas)
npm run typecheck # Strict TypeScript check
npm run build     # Production Next.js build
```

---

## Production Deployment Steps

1. **Hosting**: Deploy to a Node.js runtime host (e.g. **Google Cloud Run**, Railway, Fly.io, or Render) because `sharp` and `heic-convert` require the Node.js runtime (`export const runtime = "nodejs"`).
2. **Private Object Storage (Multi-Instance)**: The default [`LocalEncryptedStorage`](src/lib/storage/local-encrypted.ts) works out of the box on a single container instance. For multi-replica deployments, implement the [`StorageAdapter`](src/lib/storage/types.ts) interface backed by a private **GCS** or **S3** bucket with:
   - Bucket-level public access blocked
   - Server-side + client-side AES-256-GCM encryption
   - Native **24-hour Object Lifecycle Rule** to guarantee deletion even across container restarts
3. **Shared Rate Limiter (Multi-Instance)**: Replace the in-memory `QuotaTracker` in [`src/lib/limits/quota.ts`](src/lib/limits/quota.ts) with Redis/Upstash atomic counters if running multiple replicas.
4. **Environment Secrets**: Store `FASHN_API_KEY`, `STORAGE_ENCRYPTION_KEY`, `SIGNED_URL_SECRET`, and vision moderation API keys in your platform's Secret Manager. Never expose them via `NEXT_PUBLIC_*` variables.
5. **HTTPS & Cookies**: Serve strictly over HTTPS (`NODE_ENV=production` automatically enables `Secure` on the HTTP-only signed session cookie).
