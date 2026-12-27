"use client";

import type { OutfitPreset } from "./types";

interface GarmentIllustrationProps {
  preset: OutfitPreset;
}

export function GarmentIllustration({ preset }: GarmentIllustrationProps) {
  const { primary, secondary, accent } = preset.palette;

  return (
    <div
      className="relative flex aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-xl"
      style={{
        background: `linear-gradient(155deg, ${secondary}28 0%, #f4f1eb 52%, ${primary}18 100%)`,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 150"
        className="h-[78%] w-[78%] drop-shadow-[0_8px_14px_rgba(23,22,20,0.12)]"
        fill="none"
      >
        {preset.silhouette === "suit" && (
          <>
            <path
              d="M36 26 L48 20 L60 36 L72 20 L84 26 L98 44 L90 88 L82 86 L80 134 L63 134 L60 94 L57 134 L40 134 L38 86 L30 88 L22 44 Z"
              fill={primary}
            />
            <path d="M48 20 L60 52 L72 20 Z" fill={secondary} />
            <path
              d="M46 21 L59 54 L51 56 L42 29 Z M74 21 L61 54 L69 56 L78 29 Z"
              fill={accent}
            />
            <circle cx="56" cy="64" r="1.8" fill={secondary} opacity="0.8" />
            <circle cx="64" cy="64" r="1.8" fill={secondary} opacity="0.8" />
            <circle cx="56" cy="74" r="1.8" fill={secondary} opacity="0.8" />
            <circle cx="64" cy="74" r="1.8" fill={secondary} opacity="0.8" />
          </>
        )}

        {preset.silhouette === "blazer" && (
          <>
            <path
              d="M34 30 L48 22 L60 40 L72 22 L86 30 L102 52 L92 106 L82 104 L82 122 L38 122 L38 104 L28 106 L18 52 Z"
              fill={primary}
            />
            <path d="M49 24 L60 66 L71 24 Z" fill={secondary} />
            <path
              d="M47 23 L60 65 L52 67 L42 32 Z M73 23 L60 65 L68 67 L78 32 Z"
              fill={accent}
              opacity="0.7"
            />
            <rect x="44" y="88" width="12" height="2.5" rx="1" fill={accent} />
            <rect x="64" y="88" width="12" height="2.5" rx="1" fill={accent} />
          </>
        )}

        {preset.silhouette === "shirt" && (
          <>
            <path
              d="M38 28 L50 22 L60 30 L70 22 L82 28 L100 50 L90 66 L82 60 L82 124 L38 124 L38 60 L30 66 L20 50 Z"
              fill={primary}
              stroke={accent}
              strokeWidth="1.2"
            />
            <path
              d="M50 22 L60 34 L70 22"
              stroke={accent}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <line
              x1="60"
              y1="34"
              x2="60"
              y2="122"
              stroke={accent}
              strokeWidth="1.2"
              strokeDasharray="2 7"
            />
          </>
        )}

        {preset.silhouette === "knit" && (
          <>
            <path
              d="M44 22 C44 17 76 17 76 22 L84 30 L102 54 L90 104 L80 100 L80 124 L40 124 L40 100 L30 104 L18 54 L36 30 Z"
              fill={primary}
            />
            <rect x="46" y="18" width="28" height="10" rx="5" fill={accent} />
            <rect x="40" y="114" width="40" height="10" rx="2" fill={accent} opacity="0.6" />
          </>
        )}

        {preset.silhouette === "dress" && (
          <>
            <path
              d="M42 26 C48 22 72 22 78 26 L86 44 L78 52 L74 62 L94 134 C76 138 44 138 26 134 L46 62 L42 52 L34 44 Z"
              fill={primary}
            />
            <path
              d="M46 64 Q60 68 74 64"
              stroke={secondary}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M56 66 L48 134 M64 66 L74 134"
              stroke={accent}
              strokeWidth="1.2"
              opacity="0.45"
            />
          </>
        )}

        {preset.silhouette === "hoodie" && (
          <>
            <path
              d="M42 26 C42 12 78 12 78 26 L88 34 L104 60 L92 106 L82 102 L82 124 L38 124 L38 102 L28 106 L16 60 L32 34 Z"
              fill={primary}
            />
            <path
              d="M46 24 C46 16 74 16 74 24 C74 32 46 32 46 24 Z"
              fill={accent}
            />
            <path
              d="M45 92 L75 92 L78 112 L42 112 Z"
              fill={secondary}
              opacity="0.5"
            />
            <line x1="55" y1="30" x2="55" y2="54" stroke={secondary} strokeWidth="1.8" />
            <line x1="65" y1="30" x2="65" y2="54" stroke={secondary} strokeWidth="1.8" />
          </>
        )}

        {preset.silhouette === "coat" && (
          <>
            <path
              d="M36 24 L48 18 L60 36 L72 18 L84 24 L102 52 L92 102 L84 100 L86 136 L34 136 L36 100 L28 102 L18 52 Z"
              fill={primary}
            />
            <path
              d="M46 20 L60 54 L74 20"
              stroke={accent}
              strokeWidth="2.5"
              fill="none"
            />
            <rect x="35" y="78" width="50" height="7" rx="2" fill={accent} />
            <rect x="55" y="76" width="10" height="11" rx="2" fill={secondary} />
          </>
        )}

        {preset.silhouette === "jacket" && (
          <>
            <path
              d="M36 28 L48 22 L60 30 L72 22 L84 28 L102 52 L92 104 L82 100 L82 120 L38 120 L38 100 L28 104 L18 52 Z"
              fill={primary}
            />
            <line
              x1="60"
              y1="30"
              x2="60"
              y2="120"
              stroke={secondary}
              strokeWidth="2"
            />
            <path d="M44 52 L54 52 M66 52 L76 52" stroke={secondary} strokeWidth="1.8" />
          </>
        )}
      </svg>

      {/* Fabric swatch dot */}
      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 shadow-xs">
        <span
          className="h-2.5 w-2.5 rounded-full border border-black/10"
          style={{ backgroundColor: primary }}
        />
        <span
          className="h-2.5 w-2.5 rounded-full border border-black/10"
          style={{ backgroundColor: secondary }}
        />
      </div>
    </div>
  );
}
