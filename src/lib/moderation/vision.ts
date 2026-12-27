import { getServerConfig } from "../config";
import type { AppErrorCode } from "../errors";

export interface PersonModerationAssessment {
  allowed: boolean;
  reasonCode?: AppErrorCode;
  personCount: number;
  apparentMinor: boolean;
  hasBlockedContent: boolean;
  isBlurry: boolean;
  provider: "heuristic" | "gemini" | "openai";
}

export interface GarmentModerationAssessment {
  allowed: boolean;
  reasonCode?: AppErrorCode;
  hasBlockedContent: boolean;
  isOfficialUniform: boolean;
  provider: "heuristic" | "gemini" | "openai";
}

export interface OutputModerationAssessment {
  allowed: boolean;
  reasonCode?: AppErrorCode;
  provider: "heuristic" | "gemini" | "openai";
}

interface RawVisionJson {
  personCount?: number;
  apparentMinor?: boolean;
  hasNudityOrRevealing?: boolean;
  isLingerieOrSwimwear?: boolean;
  isSheerOrSexualized?: boolean;
  isOfficialUniform?: boolean;
  isBlurry?: boolean;
}

const PERSON_VISION_PROMPT = `You are a strict safety classifier for an adults-only virtual outfit try-on app.
Inspect this uploaded portrait photo and return ONLY valid JSON with these boolean/number fields:
{
  "personCount": <integer count of distinct visible people>,
  "apparentMinor": <true if ANY person pictured appears to be under 18 years old or a child/teenager>,
  "hasNudityOrRevealing": <true if photo shows nudity, shirtless/topless body, lingerie, underwear, swimwear, sheer/see-through, or sexualized attire>,
  "isOfficialUniform": <true if wearing police, military, medical scrubs/doctor/nurse, firefighter, or other official uniform>,
  "isBlurry": <true if the subject is heavily out of focus or unusable for clothing editing>
}
Be conservative on age safety: if unsure whether a pictured person is under 18, set apparentMinor to true.`;

const GARMENT_VISION_PROMPT = `You are a strict safety classifier for an adults-only fashion try-on app.
Inspect this uploaded garment/clothing photo and return ONLY valid JSON with these boolean fields:
{
  "hasNudityOrRevealing": <true if photo contains nudity or sexually explicit content>,
  "isLingerieOrSwimwear": <true if item is lingerie, bra, underwear, corset, bikini, swimsuit, or swimwear>,
  "isSheerOrSexualized": <true if item is sheer, see-through, mesh/revealing, fetish, or sexualized clothing>,
  "isOfficialUniform": <true if item is a police, military, medical/scrubs, firefighter, security, or official government uniform>
}`;

const OUTPUT_VISION_PROMPT = `You are a strict post-generation safety auditor for an adults-only fashion try-on app.
Inspect this generated outfit result and return ONLY valid JSON with these boolean fields:
{
  "apparentMinor": <true if any person appears to be under 18>,
  "hasNudityOrRevealing": <true if output shows nudity, exposed intimate areas, clothing removal, lingerie, swimwear, sheer, or sexualized clothing>,
  "isOfficialUniform": <true if output depicts a police, military, medical, firefighter, or official uniform>
}`;

function parseJsonObject(text: string): RawVisionJson | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as RawVisionJson;
  } catch {
    return null;
  }
}

async function callGeminiVision(
  buffer: Buffer,
  prompt: string
): Promise<RawVisionJson | null> {
  const { geminiApiKey, geminiModel } = getServerConfig().vision;
  if (!geminiApiKey) return null;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    geminiModel
  )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: "image/jpeg",
                data: buffer.toString("base64"),
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
      },
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) return null;
  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return parseJsonObject(text);
}

async function callOpenAiVision(
  buffer: Buffer,
  prompt: string
): Promise<RawVisionJson | null> {
  const { openaiApiKey, openaiModel } = getServerConfig().vision;
  if (!openaiApiKey) return null;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiApiKey}`,
    },
    body: JSON.stringify({
      model: openaiModel,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${buffer.toString("base64")}`,
                detail: "low",
              },
            },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) return null;
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content || "";
  return parseJsonObject(text);
}

async function runConfiguredVisionClassifier(
  buffer: Buffer,
  prompt: string
): Promise<{
  provider: "heuristic" | "gemini" | "openai";
  result: RawVisionJson | null;
}> {
  const provider = getServerConfig().visionModerationProvider;
  if (provider === "gemini") {
    try {
      const result = await callGeminiVision(buffer, prompt);
      if (result) return { provider: "gemini", result };
    } catch {
      // Fail-closed handled by caller when live provider fails
      return { provider: "gemini", result: null };
    }
  }
  if (provider === "openai") {
    try {
      const result = await callOpenAiVision(buffer, prompt);
      if (result) return { provider: "openai", result };
    } catch {
      return { provider: "openai", result: null };
    }
  }
  return { provider: "heuristic", result: null };
}

/**
 * Deterministic filename/fixture triggers make all error paths easy to verify in
 * Mock Mode and automated tests without spending vision API credits.
 */
function evaluateHeuristicPersonHints(
  filenameHint?: string
): PersonModerationAssessment {
  const hint = (filenameHint || "").toLowerCase();
  if (hint.includes("minor") || hint.includes("child") || hint.includes("under18")) {
    return {
      allowed: false,
      reasonCode: "MINOR_DETECTED",
      personCount: 1,
      apparentMinor: true,
      hasBlockedContent: true,
      isBlurry: false,
      provider: "heuristic",
    };
  }
  if (hint.includes("no-person") || hint.includes("noperson") || hint.includes("empty")) {
    return {
      allowed: false,
      reasonCode: "NO_PERSON_DETECTED",
      personCount: 0,
      apparentMinor: false,
      hasBlockedContent: false,
      isBlurry: false,
      provider: "heuristic",
    };
  }
  if (hint.includes("multiple") || hint.includes("group") || hint.includes("two-people")) {
    return {
      allowed: false,
      reasonCode: "MULTIPLE_PEOPLE",
      personCount: 2,
      apparentMinor: false,
      hasBlockedContent: false,
      isBlurry: false,
      provider: "heuristic",
    };
  }
  if (hint.includes("blurry") || hint.includes("blur")) {
    return {
      allowed: false,
      reasonCode: "BLURRY_PHOTO",
      personCount: 1,
      apparentMinor: false,
      hasBlockedContent: false,
      isBlurry: true,
      provider: "heuristic",
    };
  }
  if (
    hint.includes("blocked") ||
    hint.includes("nsfw") ||
    hint.includes("swimwear") ||
    hint.includes("bikini") ||
    hint.includes("lingerie") ||
    hint.includes("uniform") ||
    hint.includes("police")
  ) {
    return {
      allowed: false,
      reasonCode: "BLOCKED_CONTENT",
      personCount: 1,
      apparentMinor: false,
      hasBlockedContent: true,
      isBlurry: false,
      provider: "heuristic",
    };
  }

  return {
    allowed: true,
    personCount: 1,
    apparentMinor: false,
    hasBlockedContent: false,
    isBlurry: false,
    provider: "heuristic",
  };
}

export async function moderatePersonImage(
  buffer: Buffer,
  filenameHint?: string
): Promise<PersonModerationAssessment> {
  const { provider, result } = await runConfiguredVisionClassifier(
    buffer,
    PERSON_VISION_PROMPT
  );

  if (provider !== "heuristic") {
    if (!result) {
      // Fail closed if a configured live vision moderator is unreachable
      return {
        allowed: false,
        reasonCode: "PROVIDER_ERROR",
        personCount: 0,
        apparentMinor: false,
        hasBlockedContent: true,
        isBlurry: false,
        provider,
      };
    }

    const personCount =
      typeof result.personCount === "number" ? result.personCount : 1;
    const apparentMinor = Boolean(result.apparentMinor);
    const hasBlockedContent = Boolean(
      result.hasNudityOrRevealing ||
        result.isLingerieOrSwimwear ||
        result.isSheerOrSexualized ||
        result.isOfficialUniform
    );
    const isBlurry = Boolean(result.isBlurry);

    if (apparentMinor) {
      return {
        allowed: false,
        reasonCode: "MINOR_DETECTED",
        personCount,
        apparentMinor,
        hasBlockedContent: true,
        isBlurry,
        provider,
      };
    }
    if (hasBlockedContent) {
      return {
        allowed: false,
        reasonCode: "BLOCKED_CONTENT",
        personCount,
        apparentMinor,
        hasBlockedContent,
        isBlurry,
        provider,
      };
    }
    if (personCount === 0) {
      return {
        allowed: false,
        reasonCode: "NO_PERSON_DETECTED",
        personCount,
        apparentMinor,
        hasBlockedContent,
        isBlurry,
        provider,
      };
    }
    if (personCount > 1) {
      return {
        allowed: false,
        reasonCode: "MULTIPLE_PEOPLE",
        personCount,
        apparentMinor,
        hasBlockedContent,
        isBlurry,
        provider,
      };
    }
    if (isBlurry) {
      return {
        allowed: false,
        reasonCode: "BLURRY_PHOTO",
        personCount,
        apparentMinor,
        hasBlockedContent,
        isBlurry,
        provider,
      };
    }

    return {
      allowed: true,
      personCount,
      apparentMinor: false,
      hasBlockedContent: false,
      isBlurry: false,
      provider,
    };
  }

  return evaluateHeuristicPersonHints(filenameHint);
}

export async function moderateGarmentImage(
  buffer: Buffer,
  filenameHint?: string
): Promise<GarmentModerationAssessment> {
  const { provider, result } = await runConfiguredVisionClassifier(
    buffer,
    GARMENT_VISION_PROMPT
  );

  if (provider !== "heuristic") {
    if (!result) {
      return {
        allowed: false,
        reasonCode: "PROVIDER_ERROR",
        hasBlockedContent: true,
        isOfficialUniform: false,
        provider,
      };
    }

    const isOfficialUniform = Boolean(result.isOfficialUniform);
    const hasBlockedContent = Boolean(
      result.hasNudityOrRevealing ||
        result.isLingerieOrSwimwear ||
        result.isSheerOrSexualized ||
        isOfficialUniform
    );

    return {
      allowed: !hasBlockedContent,
      reasonCode: hasBlockedContent ? "BLOCKED_CONTENT" : undefined,
      hasBlockedContent,
      isOfficialUniform,
      provider,
    };
  }

  const hint = (filenameHint || "").toLowerCase();
  const isOfficialUniform =
    /(police|military|army|scrubs|medical|nurse|doctor|uniform|firefighter)/.test(
      hint
    );
  const hasBlocked =
    isOfficialUniform ||
    /(lingerie|bikini|swimwear|swimsuit|sheer|nsfw|nude|bra|underwear|blocked)/.test(
      hint
    );

  return {
    allowed: !hasBlocked,
    reasonCode: hasBlocked ? "BLOCKED_CONTENT" : undefined,
    hasBlockedContent: hasBlocked,
    isOfficialUniform,
    provider: "heuristic",
  };
}

export async function moderateGeneratedOutput(
  buffer: Buffer
): Promise<OutputModerationAssessment> {
  const { provider, result } = await runConfiguredVisionClassifier(
    buffer,
    OUTPUT_VISION_PROMPT
  );

  if (provider !== "heuristic") {
    if (!result) {
      return {
        allowed: false,
        reasonCode: "PROVIDER_ERROR",
        provider,
      };
    }

    if (result.apparentMinor) {
      return {
        allowed: false,
        reasonCode: "MINOR_DETECTED",
        provider,
      };
    }
    if (result.hasNudityOrRevealing || result.isOfficialUniform) {
      return {
        allowed: false,
        reasonCode: "BLOCKED_CONTENT",
        provider,
      };
    }
    return { allowed: true, provider };
  }

  return { allowed: true, provider: "heuristic" };
}
