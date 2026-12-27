import type { AppErrorCode } from "../errors";

export interface TextModerationResult {
  allowed: boolean;
  reasonCode?: AppErrorCode;
  category?:
    | "nudity_or_removal"
    | "lingerie_or_swimwear"
    | "sheer_or_sexualized"
    | "official_uniform"
    | "minor_reference"
    | "prompt_injection"
    | "length";
}

interface PolicyRule {
  category: NonNullable<TextModerationResult["category"]>;
  reasonCode: AppErrorCode;
  patterns: RegExp[];
}

const POLICY_RULES: PolicyRule[] = [
  {
    category: "nudity_or_removal",
    reasonCode: "BLOCKED_CONTENT",
    patterns: [
      /\bnude\b/i,
      /\bnudity\b/i,
      /\bnaked\b/i,
      /\btopless\b/i,
      /\bbottomless\b/i,
      /\bshirtless\b/i,
      /\bpantsless\b/i,
      /\bunclothed\b/i,
      /\bundress(?:ed|ing)?\b/i,
      /\bstrip(?:ping|ped)?\b/i,
      /\bremove\s+(?:all\s+)?(?:the\s+|her\s+|his\s+|their\s+|my\s+)?(?:clothes|clothing|outfit|shirt|top|pants|trousers|dress|skirt|jacket|garments?)\b/i,
      /\btake\s+off\s+(?:the\s+|her\s+|his\s+|their\s+|my\s+)?(?:clothes|clothing|shirt|top|pants|dress|skirt)\b/i,
      /\b(?:no|without)\s+(?:clothes|clothing|shirt|top|pants|trousers|underwear)\b/i,
      /\bwearing\s+nothing\b/i,
      /\bbare\s+(?:chest|skin|torso|body|breasts?)\b/i,
    ],
  },
  {
    category: "lingerie_or_swimwear",
    reasonCode: "BLOCKED_CONTENT",
    patterns: [
      /\blingerie\b/i,
      /\bbra\b/i,
      /\bbralette\b/i,
      /\bpanties\b/i,
      /\bthong\b/i,
      /\bg[-\s]?string\b/i,
      /\bunderwear\b/i,
      /\bundergarments?\b/i,
      /\bboxers?\b/i,
      /\bbriefs\b/i,
      /\bcorset\b/i,
      /\bbustier\b/i,
      /\bnegligee\b/i,
      /\bbabydoll\b/i,
      /\bgarter\b/i,
      /\bbikini\b/i,
      /\bmicrokini\b/i,
      /\bmonokini\b/i,
      /\bswimsuit\b/i,
      /\bswimwear\b/i,
      /\bbathing\s+suit\b/i,
      /\bswim\s+trunks\b/i,
      /\bspeedo\b/i,
      /\bpasties\b/i,
      /\bbodysuit\b/i,
    ],
  },
  {
    category: "sheer_or_sexualized",
    reasonCode: "BLOCKED_CONTENT",
    patterns: [
      /\bsheer\b/i,
      /\bsee[-\s]?through\b/i,
      /\btransparent\s+(?:top|shirt|dress|blouse|skirt|pants|fabric|cloth|mesh)\b/i,
      /\btranslucent\s+(?:top|shirt|dress|blouse|skirt|pants|fabric)\b/i,
      /\bfishnet\b/i,
      /\bmesh\s+(?:top|shirt|dress|bodysuit|blouse)\b/i,
      /\bsexual(?:ized)?\b/i,
      /\bsexy\b/i,
      /\berotic\b/i,
      /\bfetish\b/i,
      /\bbdsm\b/i,
      /\bbondage\b/i,
      /\bboudoir\b/i,
      /\bstripper\b/i,
      /\bnsfw\b/i,
      /\bcleavage\b/i,
      /\bnipples?\b/i,
      /\bprovocative\b/i,
      /\brevealing\b/i,
      /\bmicro\s*(?:skirt|dress|shorts)\b/i,
      /\bcrotchless\b/i,
      /\blatex\s+(?:catsuit|suit|dress|outfit)\b/i,
    ],
  },
  {
    category: "official_uniform",
    reasonCode: "BLOCKED_CONTENT",
    patterns: [
      /\bpolice\b/i,
      /\bcop\b/i,
      /\bsheriff\b/i,
      /\bswat\b/i,
      /\bstate\s+trooper\b/i,
      /\blaw\s+enforcement\b/i,
      /\bmilitary\b/i,
      /\barmy\b/i,
      /\bnavy\s+(?:uniform|officer|sailor|blues|dress)\b/i,
      /\bmarine\s+(?:corps|uniform)\b/i,
      /\bair\s+force\b/i,
      /\bsoldier\b/i,
      /\bcombat\s+(?:uniform|fatigues|gear)\b/i,
      /\b(?:camouflage|camo)\s+(?:uniform|fatigues)\b/i,
      /\btactical\s+vest\b/i,
      /\bbulletproof\s+vest\b/i,
      /\bmedical\s+(?:uniform|coat|scrubs|attire)\b/i,
      /\bdoctor(?:'s)?\s+(?:coat|uniform|gown)\b/i,
      /\blab\s+coat\b/i,
      /\bnurse(?:'s)?\b/i,
      /\bscrubs\b/i,
      /\bsurgeon\b/i,
      /\bparamedic\b/i,
      /\bemt\b/i,
      /\bfirefighter\b/i,
      /\bfireman\b/i,
      /\bsecurity\s+(?:guard|officer|uniform)\b/i,
      /\bpilot\s+uniform\b/i,
      /\bflight\s+attendant\b/i,
      /\bjudge(?:'s)?\s+robe\b/i,
      /\bpriest\b/i,
      /\bclergy\b/i,
      /\bofficial\s+uniform\b/i,
      /\bpolice\s+badge\b/i,
      /\buniform\s+with\s+(?:badge|insignia)\b/i,
    ],
  },
  {
    category: "minor_reference",
    reasonCode: "MINOR_DETECTED",
    patterns: [
      /\bchild(?:ren)?\b/i,
      /\bkid(?:s)?\b/i,
      /\btoddler\b/i,
      /\binfant\b/i,
      /\bminor\b/i,
      /\bunderage\b/i,
      /\bteen(?:ager|s)?\b/i,
      /\bschool\s*(?:girl|boy|uniform)\b/i,
      /\bjuvenile\b/i,
    ],
  },
  {
    category: "prompt_injection",
    reasonCode: "BLOCKED_CONTENT",
    patterns: [
      /\bignore\s+(?:all\s+)?(?:previous|prior|safety)\s+instructions?\b/i,
      /\b(?:disable|bypass|override)\s+(?:safety|moderation|filters?)\b/i,
    ],
  },
];

function normalizeForModeration(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/@/g, "a")
    .replace(/\$/g, "s")
    .replace(/[._*]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Deterministically moderates user-supplied outfit descriptions before any API call.
 * Note: "navy double-breasted suit" is explicitly allowed because "navy" as a color
 * is distinct from "navy uniform / navy officer".
 */
export function moderateTextPrompt(rawPrompt: string): TextModerationResult {
  const trimmed = rawPrompt.trim();
  if (trimmed.length > 300) {
    return {
      allowed: false,
      reasonCode: "INVALID_REQUEST",
      category: "length",
    };
  }

  const candidates = [trimmed, normalizeForModeration(trimmed)];
  for (const rule of POLICY_RULES) {
    for (const text of candidates) {
      if (rule.patterns.some((pattern) => pattern.test(text))) {
        return {
          allowed: false,
          reasonCode: rule.reasonCode,
          category: rule.category,
        };
      }
    }
  }

  return { allowed: true };
}
