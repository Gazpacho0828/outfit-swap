export type AppErrorCode =
  | "NO_PERSON_DETECTED"
  | "MULTIPLE_PEOPLE"
  | "BLURRY_PHOTO"
  | "UNSUPPORTED_FILE"
  | "FILE_TOO_LARGE"
  | "BLOCKED_CONTENT"
  | "MINOR_DETECTED"
  | "CONSENT_REQUIRED"
  | "API_TIMEOUT"
  | "LIMIT_REACHED"
  | "SPEND_CAP_REACHED"
  | "PROVIDER_ERROR"
  | "INVALID_REQUEST"
  | "ASSET_NOT_FOUND"
  | "UNAUTHORIZED";

export interface FriendlyErrorMeta {
  code: AppErrorCode;
  status: number;
  title: string;
  message: string;
  tip?: string;
}

export const ERROR_CATALOG: Record<AppErrorCode, FriendlyErrorMeta> = {
  NO_PERSON_DETECTED: {
    code: "NO_PERSON_DETECTED",
    status: 422,
    title: "No person detected",
    message:
      "We couldn't clearly see a person in this photo. Please upload a well-lit, front-facing photo showing your upper or full body.",
    tip: "Stand facing the camera with clear lighting and an uncluttered background.",
  },
  MULTIPLE_PEOPLE: {
    code: "MULTIPLE_PEOPLE",
    status: 422,
    title: "Multiple people detected",
    message:
      "Outfit Swap works with one adult per photo. Please choose a photo where only one person is pictured.",
    tip: "Crop out background passersby or pick a solo portrait.",
  },
  BLURRY_PHOTO: {
    code: "BLURRY_PHOTO",
    status: 422,
    title: "Photo looks blurry",
    message:
      "This photo appears out of focus or too low resolution for realistic fabric detail. Please try a sharper image.",
    tip: "Hold the camera steady in bright, even light (at least 512 px tall).",
  },
  UNSUPPORTED_FILE: {
    code: "UNSUPPORTED_FILE",
    status: 400,
    title: "Unsupported file format",
    message:
      "Please upload a JPG, PNG, WebP, or HEIC image file up to 10 MB.",
  },
  FILE_TOO_LARGE: {
    code: "FILE_TOO_LARGE",
    status: 413,
    title: "File exceeds 10 MB",
    message:
      "That image is larger than our 10 MB limit. Please pick a smaller photo or export it as JPG/WebP.",
  },
  BLOCKED_CONTENT: {
    code: "BLOCKED_CONTENT",
    status: 400,
    title: "Request not allowed",
    message:
      "This image or outfit description didn't pass our safety guidelines. We don't support nudity, lingerie, swimwear, sheer or sexualized clothing, clothing removal, or official uniforms (such as police, military, or medical).",
    tip: "Try everyday fashion categories like business, casual, formal, streetwear, seasonal, or outerwear.",
  },
  MINOR_DETECTED: {
    code: "MINOR_DETECTED",
    status: 400,
    title: "Adults 18+ only",
    message:
      "Outfit Swap is strictly for adults. This photo appears to include someone under 18 and has been rejected and not saved.",
  },
  CONSENT_REQUIRED: {
    code: "CONSENT_REQUIRED",
    status: 400,
    title: "Permission & age confirmation required",
    message:
      "Please confirm that this is a photo of you (or you have permission) and that everyone pictured is 18 or older.",
  },
  API_TIMEOUT: {
    code: "API_TIMEOUT",
    status: 504,
    title: "Generation timed out",
    message:
      "The styling service took too long to respond. Your attempt was not counted toward your limit—please try again in a moment.",
  },
  LIMIT_REACHED: {
    code: "LIMIT_REACHED",
    status: 429,
    title: "Usage limit reached",
    message:
      "You've reached your outfit generation limit for the current window. Please check back shortly.",
  },
  SPEND_CAP_REACHED: {
    code: "SPEND_CAP_REACHED",
    status: 429,
    title: "Daily service limit reached",
    message:
      "Outfit Swap has reached its configured daily generation budget. Please try again tomorrow.",
  },
  PROVIDER_ERROR: {
    code: "PROVIDER_ERROR",
    status: 502,
    title: "Couldn't generate outfit",
    message:
      "Something went wrong while generating your outfit. This attempt was not counted toward your limit—please try again.",
  },
  INVALID_REQUEST: {
    code: "INVALID_REQUEST",
    status: 400,
    title: "Invalid request",
    message: "Please check your photo and outfit selection and try again.",
  },
  ASSET_NOT_FOUND: {
    code: "ASSET_NOT_FOUND",
    status: 404,
    title: "Image expired or deleted",
    message:
      "This image is no longer available. Uploaded photos and generated looks are automatically deleted within 24 hours.",
  },
  UNAUTHORIZED: {
    code: "UNAUTHORIZED",
    status: 403,
    title: "Link expired or unauthorized",
    message:
      "This temporary image link has expired. Refresh the session or upload your photo again.",
  },
};

export class OutfitSwapError extends Error {
  public readonly code: AppErrorCode;
  public readonly status: number;
  public readonly title: string;
  public readonly tip?: string;

  constructor(code: AppErrorCode, overrideMessage?: string) {
    const meta = ERROR_CATALOG[code];
    super(overrideMessage || meta.message);
    this.name = "OutfitSwapError";
    this.code = code;
    this.status = meta.status;
    this.title = meta.title;
    this.tip = meta.tip;
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        title: this.title,
        message: this.message,
        tip: this.tip,
      },
    };
  }
}
