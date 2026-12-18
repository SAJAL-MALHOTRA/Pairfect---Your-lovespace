import React, { useId } from "react";

export interface AvatarConfig {
  skin: string;
  hairStyle: string;
  hairColor: string;
  eyeStyle: string;
  glasses: string;
  beard: string;
  accessories: string;
  sweater: string;
  shirt: string;
}

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skin: "#FCEBE3",
  hairStyle: "bob",
  hairColor: "#6E5A44",
  eyeStyle: "chibi",
  glasses: "none",
  beard: "none",
  accessories: "none",
  sweater: "#E0B8B8",
  shirt: "#FFFDF8",
};

export function parseAvatarConfig(avatarUrl: string | null | undefined, identity?: string | null): AvatarConfig {
  if (!avatarUrl) return defaultPortraitFor(identity);
  try {
    if (avatarUrl.startsWith("{")) {
      const saved = JSON.parse(avatarUrl) as Partial<AvatarConfig>;
      if ((Object.keys(DEFAULT_AVATAR_CONFIG) as (keyof AvatarConfig)[]).some(key => typeof saved[key] === "string")) {
        return applySavedPortrait(saved);
      }
    }
  } catch (e) {
    console.error("Failed to parse avatar config", e);
  }
  return defaultPortraitFor(identity);
}

export function applySavedPortrait(saved: Partial<AvatarConfig>): AvatarConfig {
  const config = { ...DEFAULT_AVATAR_CONFIG };
  for (const key of Object.keys(config) as (keyof AvatarConfig)[]) {
    if (typeof saved[key] === "string") config[key] = saved[key];
  }
  return config;
}

export function stringifyAvatarConfig(config: AvatarConfig): string {
  return JSON.stringify(config);
}

// ── OPTIONS DEFINITION ──────────────────────────────────────────────────────
export const SKIN_TONES = [
  { name: "Light Cream", value: "#FCEBE3" },
  { name: "Warm Beige", value: "#F5D6C6" },
  { name: "Tan Peach", value: "#E5B299" },
  { name: "Honey Brown", value: "#A97E63" },
  { name: "Rich Espresso", value: "#704D38" },
];

export const HAIR_STYLES = [
  { name: "Classic Bob", value: "bob" },
  { name: "Short Crop", value: "short-crop" },
  { name: "Side Part", value: "side-part" },
  { name: "Long Waves", value: "long" },
  { name: "Cozy Bun", value: "bun" },
  { name: "Curly Afro", value: "afro" },
  { name: "Clean Bald", value: "bald" },
];

export const HAIR_COLORS = [
  { name: "Espresso Black", value: "#2E251E" },
  { name: "Warm Brown", value: "#6E5A44" },
  { name: "Dusty Brown", value: "#8C7355" },
  { name: "Honey Blonde", value: "#D9C3A0" },
  { name: "Auburn Red", value: "#A8636E" },
  { name: "Soft Grey", value: "#A39E98" },
];

export const EYE_STYLES = [
  { name: "Bright Gaze", value: "chibi" },
  { name: "Soft Glance", value: "dot" },
  { name: "Playful Wink", value: "wink" },
  { name: "Eyes Closed", value: "sleepy" },
];

export const GLASSES_OPTIONS = [
  { name: "No Glasses", value: "none" },
  { name: "Round Spectacles", value: "round" },
  { name: "Square Frames", value: "square" },
];

export const BEARD_OPTIONS = [
  { name: "No Beard", value: "none" },
  { name: "Soft Stubble", value: "stubble" },
  { name: "Full Cozy Beard", value: "full" },
];

export const ACCESSORIES_OPTIONS = [
  { name: "No Accessory", value: "none" },
  { name: "Cozy Beanie", value: "beanie" },
  { name: "Red Bow", value: "bow" },
  { name: "Little Heart Clip", value: "heart" },
];

export const SWEATER_COLORS = [
  { name: "Blush Pink", value: "#E0B8B8" },
  { name: "Sage Green", value: "#A8BDB2" },
  { name: "Soft Lavender", value: "#D2C4D8" },
  { name: "Gold Ochre", value: "#C8A882" },
  { name: "Terracotta Coral", value: "#CD8D8D" },
  { name: "Warm Charcoal", value: "#4A4D53" },
];

export const SHIRT_COLORS = [
  { name: "Paper White", value: "#FFFDF8" },
  { name: "Soft Charcoal", value: "#3A3E45" },
  { name: "Mustard Gold", value: "#E5C387" },
];

const DEFAULT_PORTRAITS: ReadonlyArray<Partial<AvatarConfig>> = [
  { hairStyle: "bob", hairColor: "#6E5A44", sweater: "#E0B8B8" },
  { hairStyle: "side-part", hairColor: "#2E251E", sweater: "#A8BDB2" },
  { hairStyle: "bun", hairColor: "#A8636E", sweater: "#D2C4D8", glasses: "round" },
  { hairStyle: "afro", hairColor: "#2E251E", sweater: "#C8A882" },
  { hairStyle: "long", hairColor: "#8C7355", sweater: "#CD8D8D" },
  { hairStyle: "short-crop", hairColor: "#6E5A44", sweater: "#4A4D53" },
];

export function defaultPortraitFor(identity?: string | null): AvatarConfig {
  if (!identity) return DEFAULT_AVATAR_CONFIG;
  let hash = 0;
  for (const character of identity.trim().toLowerCase()) {
    hash = (Math.imul(hash, 31) + (character.codePointAt(0) ?? 0)) >>> 0;
  }
  return { ...DEFAULT_AVATAR_CONFIG, ...DEFAULT_PORTRAITS[hash % DEFAULT_PORTRAITS.length] };
}

interface PortraitAvatarProps extends React.SVGProps<SVGSVGElement> {
  config: AvatarConfig;
  pose?: "standing" | "writing" | "drinking-coffee" | "profile" | "hugging";
  noBackground?: boolean;
}

const FACE = "M99 96C101 74 119 60 138 60c25 0 45 16 48 39l-2 23c-1 14-13 34-32 41-12 4-22 1-31-5-14-9-22-26-23-42Z";
const COAT = "M65 232c1-26 6-49 18-61 11-11 29-14 43-19h27c17 5 36 8 49 19 13 12 17 34 18 61Z";
const NECK = "M124 146l1 11c-2 7-7 11-14 14 7 13 18 19 28 18 11-1 21-8 28-20-8-3-13-8-13-15l2-13Z";

const HAIR: Record<string, { shape: string; sweep: string; strokes: string; back?: string }> = {
  bob: {
    back: "M94 69c-13 10-19 30-17 49 2 16-1 28-7 38 12 8 30 11 44 2l54 1c15 6 31 3 40-7-11-12-11-22-11-40 1-27-16-53-36-58Z",
    shape: "M89 113C74 89 89 54 112 44c17-8 36-7 48-1 21-2 38 19 39 42 1 15-3 27-9 37l-7-14c2-15-4-29-16-39-14 15-34 24-58 25-9 10-12 19-10 29Z",
    sweep: "M88 92c7-24 28-44 54-43 15 0 25 5 28 10-15-1-25 10-40 17-14 7-27 10-42 16Z",
    strokes: "M93 85c16-23 41-36 65-30 M102 88c25-5 42-17 53-25 M173 67c14 12 18 24 17 39 M86 129c4 11 4 21 0 26 M194 130c0 10 3 17 7 22",
  },
  "short-crop": {
    shape: "M95 109c-9-9-10-23-5-33-4-9 3-19 13-20 2-10 14-15 24-11 10-8 26-7 34 1 15-2 27 7 28 20 11 6 12 22 6 31l-7 15-5-26c-7-2-13-10-18-17-17 14-39 5-59 16Z",
    sweep: "M93 75c14-22 38-24 66-22-11 12-36 9-48 17-7 5-11 7-18 5Z",
    strokes: "M101 73c13-10 29-13 47-12 M111 78c13-5 32-6 43-13 M176 65c7 3 11 10 13 17",
  },
  "side-part": {
    shape: "M95 113c-12-11-14-29-7-44 6-15 20-23 33-23 11-8 28-10 42-3 18 0 33 15 37 31 4 16-1 29-10 40l-5-22c-11-8-22-17-26-30-14 25-38 17-55 32l-5 23Z",
    sweep: "M87 88c4-23 22-39 46-43 12-2 21 0 27 4-13 16-30 22-49 25-10 1-17 7-24 14Z",
    strokes: "M95 79c12-15 32-13 52-25 M104 83c20-4 37-7 48-22 M168 55c11 10 12 17 25 26 M176 56c12 6 16 13 20 20",
  },
  long: {
    back: "M96 58C72 76 73 104 72 124c-1 25-14 36-13 61 1 12 8 22 20 24-4-12-1-23 8-30 0 14 8 23 18 21l66-5c11 11 32 16 45 5-14-7-13-21-10-32 7 6 11 10 18 10-15-15-14-41-15-64-1-39-21-67-58-72Z",
    shape: "M85 121C73 101 80 73 98 54c15-14 29-17 43-15 20-4 39 5 52 23 13 17 14 35 8 55l-12 6c0-27-12-44-25-56-22 17-47 9-59 25-7 10-7 22-9 39Z",
    sweep: "M83 95c8-28 34-49 56-50 11-1 21 0 25 7-20 13-37 10-55 18-12 5-20 14-26 25Z",
    strokes: "M88 89c15-20 38-23 59-33 M177 57c12 12 17 21 19 39 M79 133c0 26-14 36-11 57 M202 121c-3 30 6 49 9 53",
  },
  bun: {
    back: "M143 49c-10-8-11-22-3-29 6-6 12-7 19-6 6-5 15-3 20 1 9 6 9 15 4 23-4 10-12 15-20 15Z",
    shape: "M94 112c-9-11-13-28-5-43 8-17 27-29 49-29 26-2 49 12 56 33 4 12 3 28-4 40l-6-16c-2-12-6-20-13-28-19 17-43 17-64 19-8 10-7 21-9 32Z",
    sweep: "M90 84c13-25 44-41 70-35 8 2 12 5 13 8-17 2-35 11-53 15-12 3-21 7-30 12Z",
    strokes: "M95 82c20-13 50-17 65-26 M108 82c17-1 36-6 49-14 M173 64c8 6 15 19 18 32 M145 30c9-10 22-13 31-9 M149 36c6-4 12-6 20-8",
  },
  afro: {
    shape: "M94 126c-13-2-20-13-17-24-10-3-13-16-6-25-4-10 3-20 13-23 0-12 11-20 23-18 7-11 19-15 31-8 10-8 23-5 31 4 12-2 23 6 25 17 12 4 17 14 14 24 8 10 6 23-3 31 2 12-5 22-16 25l-5-33c-8 0-17-6-21-14-5 6-15 10-24 5-8 6-20 7-26 1-6 5-10 7-16 6Z",
    sweep: "M79 95c-4-15 7-23 15-26-3-11 8-23 21-21 6-11 18-15 28-10 7-5 17-1 20 5-17-1-24 13-38 14-7 6-9 16-23 18-8 8-15 10-23 20Z",
    strokes: "M85 74q2-10 12-9 M102 58q6-12 16-7 M118 46q6-9 17-7 M142 40q9-8 17 0 M168 44q12-5 16 7 M184 59q11 1 15 11 M195 81q8 4 6 13 M78 98q3-7 10-8 M105 74q2-9 12-12 M149 58q9-7 17-2",
  },
};

const paint = (value: string, fallback: string) =>
  /^#[\da-f]{6}$/i.test(value) ? value : fallback;
const tint = (color: string, withColor: string, percent: number) =>
  `color-mix(in srgb, ${color}, ${withColor} ${percent}%)`;

function PortraitEyes({ style }: { style: string }) {
  const openEye = (x: number, narrow: boolean) => (
    <g transform={`translate(${x} 0)`}>
      <path d={narrow ? "M-10 111q10-10 20-1-8 7-20 1Z" : "M-11 110q10-11 21-1-7 9-21 1Z"} fill="#FFF1DF" />
      <ellipse cx="1" cy={narrow ? "109" : "108.5"} rx={narrow ? "4.8" : "5.1"} ry={narrow ? "5" : "6.2"} fill="#362827" />
      <circle cx="-.6" cy="106.6" r="1.65" fill="#FFF7E8" />
      <path d={narrow ? "M-11 111q10-10 21-2" : "M-12 110q10-12 23-1"} stroke="#452F32" strokeWidth="2.7" fill="none" strokeLinecap="round" />
    </g>
  );
  const closedEye = (x: number, wink: boolean) => (
    <path d={wink ? `M${x - 11} 108q10 11 21 0` : `M${x - 10} 110q10-8 20 0`} fill="none" stroke="#452F32" strokeWidth="3" strokeLinecap="round" />
  );
  return (
    <g>
      <path d="M107 99q9-9 21-4M151 95q12-7 23 2" fill="none" stroke="#52363A" strokeWidth="2.6" strokeLinecap="round" />
      {style === "wink" || style === "sleepy" ? closedEye(118, style === "wink") : openEye(118, style === "dot")}
      {style === "sleepy" ? closedEye(162, false) : openEye(162, style === "dot")}
    </g>
  );
}

export function PortraitAvatar({
  config,
  pose = "standing",
  className = "w-24 h-24",
  noBackground = false,
  ...props
}: PortraitAvatarProps) {
  const id = useId();
  const layer = (name: string) => `url(#${id}-${name})`;
  const skin = paint(config.skin, DEFAULT_AVATAR_CONFIG.skin);
  const hairColor = paint(config.hairColor, DEFAULT_AVATAR_CONFIG.hairColor);
  const sweater = paint(config.sweater, DEFAULT_AVATAR_CONFIG.sweater);
  const shirt = paint(config.shirt, DEFAULT_AVATAR_CONFIG.shirt);
  const skinShadow = tint(skin, "#914D50", 33);
  const skinInk = tint(skin, "#603946", 68);
  const hairInk = tint(hairColor, "#302337", 65);
  const coatInk = tint(sweater, "#49344D", 55);
  const hair = HAIR[Object.hasOwn(HAIR, config.hairStyle) ? config.hairStyle : "bob"];
  const tilt = pose === "writing" ? 6 : pose === "hugging" ? -7 : pose === "drinking-coffee" ? -3 : 0;
  const showHair = config.hairStyle !== "bald";

  return (
    <svg viewBox="0 0 280 280" className={className} {...props}>
      <defs>
        <radialGradient id={`${id}-paper`} cx=".44" cy=".30" r=".74">
          <stop stopColor="#FFF9ED" />
          <stop offset="1" stopColor={tint(sweater, "#FBF1E5", 77)} />
        </radialGradient>
        <linearGradient id={`${id}-skin`} x1=".22" y1=".03" x2=".88" y2=".92">
          <stop stopColor={tint(skin, "#FFF1D9", 21)} />
          <stop offset=".48" stopColor={skin} />
          <stop offset="1" stopColor={skinShadow} />
        </linearGradient>
        <linearGradient id={`${id}-hair`} x1=".19" y1=".14" x2=".87" y2=".94">
          <stop stopColor={tint(hairColor, "#FFDABA", 14)} />
          <stop offset=".62" stopColor={hairColor} />
          <stop offset="1" stopColor={hairInk} />
        </linearGradient>
        <linearGradient id={`${id}-coat`} x1=".23" x2=".86" y1="0" y2="1">
          <stop stopColor={tint(sweater, "#FFF2E1", 17)} />
          <stop offset=".65" stopColor={sweater} />
          <stop offset="1" stopColor={tint(sweater, "#865871", 31)} />
        </linearGradient>
        <radialGradient id={`${id}-rouge`}>
          <stop stopColor="#C9656E" stopOpacity=".55" />
          <stop offset="1" stopColor="#C9656E" stopOpacity="0" />
        </radialGradient>
        <pattern id={`${id}-grain`} width="60" height="60" patternUnits="userSpaceOnUse">
          <image href="/cotton-fibers.png" width="60" height="60" />
        </pattern>
      </defs>

      {!noBackground && (
        <>
          <rect width="280" height="280" fill={layer("paper")} />
          <rect width="280" height="280" fill={layer("grain")} opacity=".95" />
        </>
      )}
      {showHair && hair?.back && (
        <path d={hair.back} transform={`rotate(${tilt} 140 149)`} fill={layer("hair")} stroke={hairInk} strokeWidth="1.6" />
      )}

      <path d={COAT} fill={layer("coat")} stroke={coatInk} strokeOpacity=".52" strokeWidth="1.65" />
      <path d={COAT} fill={layer("grain")} opacity=".95" />
      <path d="M69 227c8-25 5-38 18-52l13-8c-14 18-15 38-13 65H65ZM168 161c30 8 38 26 48 52l4 19h-22c-3-33-9-54-30-71Z" fill={coatInk} opacity=".22" />
      <path d="M90 188q-6 16-3 30m10-26q-4 11-3 23m100-24q8 17 8 30m-15-26q5 11 6 23" fill="none" stroke={coatInk} opacity=".47" strokeWidth="1.6" strokeLinecap="round" />
      <path d={NECK} fill={layer("skin")} stroke={skinShadow} strokeWidth="1.15" />
      <path d="M125 151l30-8-1 12c-3 5-14 13-25 12l-6-4Z" fill={skinShadow} />
      <path d="M111 163c7 11 17 16 27 18 12-1 21-8 30-19l8 5c-9 15-23 25-38 25-14-1-27-9-34-23Z" fill={shirt} stroke={coatInk} strokeOpacity=".53" strokeWidth="1.5" />
      <path d="M113 169q10 15 25 17 14-2 27-17m-51 3 4-4m4 11 4-5m6 10 1-5m8 6-1-5m10 2-2-4m10 0-3-4m10-2-3-4" fill="none" stroke={coatInk} strokeOpacity=".43" strokeWidth="1.35" strokeLinecap="round" />

      {pose === "writing" && (
        <g>
          <path d="M100 204q28-6 73 9l-7 21h-63Z" fill="#FFFAE8" stroke="#C4A88E" strokeWidth="1.7" />
          <path d="M112 214q22 0 36 4m-32 3q14 0 25 3" fill="none" stroke="#CCADA0" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M186 192q-8 16-36 18" fill="none" stroke={coatInk} strokeWidth="15" strokeLinecap="round" />
          <path d="M186 191q-8 14-35 17" fill="none" stroke={sweater} strokeWidth="12" strokeLinecap="round" />
          <path d="M145 204q8-8 15-3 5 4-3 9l-10 2q-6-2-2-8Z" fill={layer("skin")} stroke={skinInk} strokeWidth="1.1" />
          <path d="m146 216 18-25 3 3-19 23-3 3Z" fill="#4C696F" />
        </g>
      )}
      {pose === "drinking-coffee" && (
        <g>
          <path d="M102 203q14 2 28-8" fill="none" stroke={coatInk} strokeWidth="18" strokeLinecap="round" />
          <path d="M102 201q14 2 28-8" fill="none" stroke={sweater} strokeWidth="15" strokeLinecap="round" />
          <path d="M152 182q16-2 13 9-2 10-14 8" fill="#FFFAED" stroke="#B58A78" strokeWidth="2.4" />
          <path d="M128 177h25l1 15q0 13-13 13t-13-13Z" fill="#FDF2DD" stroke="#AB786F" strokeWidth="1.6" />
          <ellipse cx="140.5" cy="177.5" rx="12.2" ry="3.4" fill="#887062" stroke="#FFFAED" strokeWidth="2" />
          <path d="M132 190q-4 8 1 12-7 4-13-1-4-9 4-14 5-3 8 3Z" fill={layer("skin")} stroke={skinInk} strokeWidth="1.15" />
          <path d="M134 169q-5-4-1-10m11 10q5-4 2-10" stroke="#AF8B82" opacity=".62" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      )}
      {pose === "hugging" && (
        <g>
          <path d="M94 187q24 30 53 17m43-17q-18 24-39 22" fill="none" stroke={coatInk} strokeWidth="20" strokeLinecap="round" />
          <path d="M93 186q24 26 54 16m43-17q-17 22-37 22" fill="none" stroke={sweater} strokeWidth="15" strokeLinecap="round" />
          <path d="M142 197q6-5 13-1l10 6q3 4-3 8-10 1-20-4-5-4 0-9Z" fill={layer("skin")} stroke={skinInk} strokeWidth="1.2" />
        </g>
      )}

      <g transform={`rotate(${tilt} 140 149)`}>
        <path d="M101 111c-11-12-22-2-16 9 3 6 8 10 16 8m80-17c9-10 20-4 17 7-3 6-8 11-17 11" fill={layer("skin")} stroke={skinShadow} strokeWidth="1.6" />
        <path d="M90 117q4-5 10 3m92-3q-5-4-10 3" stroke={skinInk} strokeWidth="1.3" strokeOpacity=".65" fill="none" strokeLinecap="round" />
        <path d={FACE} fill={layer("skin")} stroke={skinInk} strokeOpacity=".47" strokeWidth="1.45" />
        <path d="M167 76c13 16 9 32 6 44-3 17-16 32-30 43 18 2 39-16 41-41l2-23-3-14Z" fill={skinShadow} opacity=".57" />
        <path d={FACE} fill={layer("grain")} opacity=".86" />
        <ellipse cx="108" cy="124" rx="16" ry="9" fill={layer("rouge")} />
        <ellipse cx="170" cy="122" rx="15" ry="9" fill={layer("rouge")} />
        <path d="M105 123h.4m4-2h.4m4 2h.4m49-1h.4m4-2h.4m4 2h.4" fill="none" stroke={skinInk} opacity=".66" strokeWidth="1.8" strokeLinecap="round" />
        {config.beard === "stubble" && (
          <path d="M103 132q13 23 35 26 24 1 38-28" fill="none" stroke={hairInk} strokeOpacity=".7" strokeWidth="2.2" strokeDasharray=".4 4" strokeLinecap="round" />
        )}
        {config.beard === "full" && (
          <g>
            <path d="M101 122c5 18 13 20 18 13q18-13 36 0c7 7 16 1 24-13-3 24-18 43-38 44-16 0-33-13-40-44Z" fill={layer("hair")} stroke={hairInk} strokeOpacity=".63" strokeWidth="1.4" />
            <path d="M108 136q6 15 21 23m41-22q-6 13-17 19" fill="none" stroke={tint(hairColor, "#FFF0DC", 41)} strokeOpacity=".62" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        )}
        <PortraitEyes style={config.eyeStyle} />
        <path d="M141 108q-2 11-6 15 3 3 8 1" fill="none" stroke={skinInk} strokeWidth="1.65" strokeLinecap="round" />
        <path d="M135 120q2 2 6 1" stroke={tint(skin, "#FFF2D9", 66)} strokeWidth="1.65" fill="none" strokeLinecap="round" />
        <path d={config.eyeStyle === "wink" ? "M129 134q11 4 22-5-4 12-13 12-6 0-9-7Z" : "M130 134q11 2 20-4-5 9-12 9-5 0-8-5Z"} fill={config.beard === "full" ? "#FAE5CF" : tint(skin, "#9B4256", 78)} />
        {config.glasses !== "none" && (
          <g fill="#FFF4E3" fillOpacity=".11" stroke="#583F46" strokeWidth="2.55" strokeLinecap="round">
            {config.glasses === "round" ? (
              <><ellipse cx="118" cy="108.5" rx="15" ry="13.5" /><ellipse cx="162" cy="108.5" rx="15" ry="13.5" /></>
            ) : config.glasses === "square" && (
              <><rect x="102" y="97" width="31" height="23" rx="5.5" /><rect x="147" y="97" width="31" height="23" rx="5.5" /></>
            )}
            {(config.glasses === "round" || config.glasses === "square") && (
              <path d="M133 108q7-5 14 0m-44-1-8-3m83 3 9-4" fill="none" />
            )}
          </g>
        )}

        {showHair && hair && (
          <g>
            <path d={hair.shape} fill={layer("hair")} stroke={hairInk} strokeWidth="2" strokeLinejoin="round" />
            <path d={hair.shape} fill={layer("grain")} />
            <path d={hair.sweep} fill={tint(hairColor, "#FFCBA2", 38)} opacity=".58" />
            <path d={hair.strokes} stroke={tint(hairColor, "#FFF1DA", 55)} strokeOpacity=".53" strokeWidth="1.45" strokeLinecap="round" fill="none" />
          </g>
        )}

        {config.accessories === "beanie" && (
          <g>
            <circle cx="126" cy="30" r="11" fill={shirt} stroke={coatInk} strokeWidth="1.7" />
            <path d="M83 79c2-25 15-42 32-47 22-7 53 3 67 20 6 7 9 14 11 19Z" fill={layer("coat")} stroke={coatInk} strokeWidth="1.8" />
            <path d="M82 73q45-16 109-9l4 14q-59-6-111 11Z" fill={sweater} stroke={coatInk} strokeWidth="2" />
            <path d="M94 72l3 9m6-12 3 9m7-12 3 9m8-12 2 9m8-10 2 8m8-9 2 9m9-9 1 8m9-9 2 9m8-8 2 8m7-7 3 8" fill="none" stroke={coatInk} strokeOpacity=".53" strokeWidth="1.5" />
          </g>
        )}
        {config.accessories === "bow" && (
          <g transform="rotate(13 170 59)" stroke="#924858" strokeWidth="1.5">
            <path d="M167 61l-17 16 10 1 4 6 10-18 8 13 4-5 9-1-18-15" fill="#CF6175" />
            <path d="M171 57c-7-7-17-14-22-11-7 4-3 16 1 19 7 2 15-3 22-4 8 1 16 7 21 2 2-5 3-15-2-18-6-2-13 7-20 12Z" fill="#E98696" />
            <rect x="167" y="54" width="9" height="10" rx="3.5" fill="#D56880" />
            <path d="m153 54 10 3m17 0 10-4" fill="none" stroke="#FFF3DD" strokeOpacity=".55" />
          </g>
        )}
        {config.accessories === "heart" && (
          <g transform="rotate(18 178 76)">
            <path d="M166 78h24" stroke="#F3C89D" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M177 74c-6-7-14 0-6 7l6 5 7-6c8-8 1-14-7-6Z" fill="#DB8091" stroke="#893E53" strokeWidth="1.3" />
            <path d="M171 75q1-2 4 0" fill="none" stroke="#FFF4DB" strokeWidth="1.3" strokeLinecap="round" />
          </g>
        )}
      </g>
    </svg>
  );
}
