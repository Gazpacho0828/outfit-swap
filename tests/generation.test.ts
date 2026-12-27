import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { quotaTracker } from "@/lib/limits/quota";
import { FashnOutfitProvider } from "@/lib/providers/fashn";
import { MockOutfitProvider } from "@/lib/providers/mock";

async function makePortraitBuffer(): Promise<Buffer> {
  return sharp({
    create: {
      width: 480,
      height: 640,
      channels: 3,
      background: { r: 220, g: 215, b: 205 },
    },
  })
    .jpeg({ quality: 90 })
    .toBuffer();
}

describe("Outfit generation providers & quota accounting", () => {
  beforeEach(() => {
    process.env.MOCK_GENERATION_DELAY_MS = "0";
    process.env.RATE_LIMIT_MAX_GENERATIONS = "2";
    process.env.DAILY_SPEND_CAP_USD = "0.15";
    quotaTracker.resetForTesting();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("MockOutfitProvider generates valid outfit previews across all modes and areas", async () => {
    const provider = new MockOutfitProvider();
    const person = await makePortraitBuffer();
    const garment = await makePortraitBuffer();

    const presetOut = await provider.generate({
      personImage: person,
      personContentType: "image/jpeg",
      mode: "preset",
      replaceArea: "full_outfit",
      prompt: "navy double-breasted suit, white shirt",
      outfitLabel: "Navy Double-Breasted Suit",
      seed: 101,
    });
    expect(presetOut.provider).toBe("mock");
    expect(presetOut.costUsd).toBe(0);
    const meta = await sharp(presetOut.imageBuffer).metadata();
    expect(meta.width).toBe(480);
    expect(meta.height).toBe(640);

    const garmentOut = await provider.generate({
      personImage: person,
      personContentType: "image/jpeg",
      mode: "garment_upload",
      replaceArea: "outerwear",
      garmentImage: garment,
      garmentContentType: "image/jpeg",
      outfitLabel: "Uploaded Trench",
      seed: 202,
    });
    expect(garmentOut.imageBuffer.byteLength).toBeGreaterThan(1000);
  });

  it("MockOutfitProvider supports simulated timeout without charging quota", async () => {
    const provider = new MockOutfitProvider();
    const person = await makePortraitBuffer();
    const userId = "user_timeout_test";

    quotaTracker.checkAllowance(userId, 0.075);

    await expect(
      provider.generate({
        personImage: person,
        personContentType: "image/jpeg",
        mode: "text_prompt",
        replaceArea: "top",
        prompt: "simulate timeout",
        outfitLabel: "Timeout test",
      })
    ).rejects.toMatchObject({ code: "API_TIMEOUT" });

    // Because generation failed, recordSuccess was never called -> 0 usage
    expect(quotaTracker.getStatus(userId, 0.075).used).toBe(0);
    expect(quotaTracker.getDailySpendUsd()).toBe(0);
  });

  it("enforces per-user rate limit and daily spend cap on successful generations only", () => {
    const userA = "user_a";
    const userB = "user_b";

    // Two successful calls for userA hit the per-user cap (2) and daily cap ($0.15)
    quotaTracker.checkAllowance(userA, 0.075);
    quotaTracker.recordSuccess(userA, 0.075);

    quotaTracker.checkAllowance(userA, 0.075);
    quotaTracker.recordSuccess(userA, 0.075);

    expect(() => quotaTracker.checkAllowance(userA, 0.075)).toThrowError(
      /limit/i
    );

    // User B is under their personal limit, but blocked by global daily spend cap ($0.15)
    expect(() => quotaTracker.checkAllowance(userB, 0.075)).toThrowError(
      /daily/i
    );
  });

  it("FashnOutfitProvider routes garment photos to tryon-max and text prompts to edit with base64 privacy", async () => {
    process.env.FASHN_API_KEY = "test-fashn-secret-key";
    process.env.FASHN_TIMEOUT_MS = "10000";
    const provider = new FashnOutfitProvider();
    const person = await makePortraitBuffer();
    const garment = await makePortraitBuffer();
    const fakeOutputB64 = `data:image/jpeg;base64,${person.toString("base64")}`;

    const calls: Array<{ url: string; body?: Record<string, unknown> }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const body = init?.body
        ? (JSON.parse(String(init.body)) as Record<string, unknown>)
        : undefined;
      calls.push({ url, body });

      if (url.endsWith("/run")) {
        return new Response(JSON.stringify({ id: "pred_123", error: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          id: "pred_123",
          status: "completed",
          output: [fakeOutputB64],
          error: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    // 1. Garment photo -> tryon-max with return_base64: true
    const tryOnRes = await provider.generate({
      personImage: person,
      personContentType: "image/jpeg",
      mode: "garment_upload",
      replaceArea: "top",
      garmentImage: garment,
      garmentContentType: "image/jpeg",
      outfitLabel: "Silk Blouse",
    });

    expect(tryOnRes.modelUsed).toBe("tryon-max");
    expect(calls[0].body?.model_name).toBe("tryon-max");
    expect(
      (calls[0].body?.inputs as Record<string, unknown>).return_base64
    ).toBe(true);

    // 2. Text-only description -> edit with preservation instructions
    calls.length = 0;
    const editRes = await provider.generate({
      personImage: person,
      personContentType: "image/jpeg",
      mode: "text_prompt",
      replaceArea: "full_outfit",
      prompt: "navy double-breasted suit, white shirt",
      outfitLabel: "Navy Suit",
    });

    expect(editRes.modelUsed).toBe("edit");
    expect(calls[0].body?.model_name).toBe("edit");
    const editPrompt = String(
      (calls[0].body?.inputs as Record<string, unknown>).prompt
    );
    expect(editPrompt).toContain("navy double-breasted suit, white shirt");
    expect(editPrompt).toMatch(/strictly preserve/i);
  });

  it("FashnOutfitProvider maps ContentModerationError to BLOCKED_CONTENT", async () => {
    process.env.FASHN_API_KEY = "test-fashn-secret-key";
    const provider = new FashnOutfitProvider();
    const person = await makePortraitBuffer();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/run")) {
        return new Response(JSON.stringify({ id: "pred_mod", error: null }), {
          status: 200,
        });
      }
      return new Response(
        JSON.stringify({
          id: "pred_mod",
          status: "failed",
          error: {
            name: "ContentModerationError",
            message: "Blocked by safety policy",
          },
        }),
        { status: 200 }
      );
    });

    await expect(
      provider.generate({
        personImage: person,
        personContentType: "image/jpeg",
        mode: "text_prompt",
        replaceArea: "top",
        prompt: "casual cardigan",
        outfitLabel: "Cardigan",
      })
    ).rejects.toMatchObject({ code: "BLOCKED_CONTENT" });
  });
});
