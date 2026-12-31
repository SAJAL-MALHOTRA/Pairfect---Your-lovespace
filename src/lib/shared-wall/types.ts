export type WallViewMode = "board" | "archive";
export type WallFilter = "all" | "photos" | "letters" | "moments";

export type WallPaperColor = "butter" | "blush" | "mint" | "sky" | "lilac";
export type WallPinCharm = "heart" | "star" | "moon" | "clover" | "spark";
export type WallMagnetKind =
  | "mascot"
  | "strawberry"
  | "cassette"
  | "plane"
  | "matcha"
  | "wax";

export interface PhotoStripImageRow {
  id?: string;
  url: string;
  position: number;
}

export interface SharedWallPhotoStrip {
  id: string;
  pair_id: string;
  caption?: string | null;
  title?: string | null;
  frame_color?: string | null;
  created_at: string;
  photo_strip_images?: PhotoStripImageRow[] | null;
}

export interface SharedWallLetter {
  id: string;
  pair_id: string;
  sender_id?: string | null;
  unseal_at?: string | null;
  content?: unknown;
  wax_color?: string | null;
  sent_at?: string | null;
  created_at?: string | null;
}

export interface SharedWallMoment {
  id: string;
  pair_id: string;
  created_by: string;
  title: string;
  description?: string | null;
  photo_url?: string | null;
  moment_date?: string | null;
  created_at: string;
}

export type UnifiedWallItem =
  | {
      id: string;
      dbId: string;
      type: "photo";
      sortDate: number;
      searchString: string;
      data: SharedWallPhotoStrip;
    }
  | {
      id: string;
      dbId: string;
      type: "letter";
      sortDate: number;
      searchString: string;
      data: SharedWallLetter;
    }
  | {
      id: string;
      dbId: string;
      type: "moment";
      sortDate: number;
      searchString: string;
      data: SharedWallMoment;
    };

export interface PinPosition {
  x: number;
  y: number;
  rotate: number;
  paper?: WallPaperColor;
  charm?: WallPinCharm;
}

export interface WallMagnetItem {
  id: string;
  kind: WallMagnetKind;
  x: number;
  y: number;
  rotate: number;
}

export interface WallBoardState {
  positions: Record<string, PinPosition>;
  magnets: WallMagnetItem[];
  updatedAt?: number;
}

export const PAPER_STOCKS: Record<
  WallPaperColor,
  { label: string; cardClass: string; swatchClass: string }
> = {
  butter: {
    label: "Buttercream",
    cardClass: "bg-[#FEF3C7] border-[#F6D365] text-[#3B2614]",
    swatchClass: "bg-[#FEF08A] border-[#EAB308]",
  },
  blush: {
    label: "Rose Blush",
    cardClass: "bg-[#FFE6EE] border-[#F7B8CC] text-[#3B1826]",
    swatchClass: "bg-[#FFE4E8] border-[#F472B6]",
  },
  mint: {
    label: "Sage Mint",
    cardClass: "bg-[#E2F7EC] border-[#A7E3C3] text-[#173527]",
    swatchClass: "bg-[#DCFCE7] border-[#34D399]",
  },
  sky: {
    label: "Cloud Sky",
    cardClass: "bg-[#E4F3FE] border-[#AED9FA] text-[#173046]",
    swatchClass: "bg-[#E0F2FE] border-[#38BDF8]",
  },
  lilac: {
    label: "Soft Lilac",
    cardClass: "bg-[#F3EAFF] border-[#D7BEF9] text-[#2F1B4A]",
    swatchClass: "bg-[#F3E8FF] border-[#A855F7]",
  },
};

export const PIN_CHARMS: Record<
  WallPinCharm,
  { label: string; glyph: string; bgClass: string }
> = {
  heart: { label: "Rose Heart", glyph: "♥", bgClass: "bg-[#E8527D]" },
  star: { label: "Honey Star", glyph: "★", bgClass: "bg-[#F59E0B]" },
  moon: { label: "Twilight Moon", glyph: "☾", bgClass: "bg-[#7C3AED]" },
  clover: { label: "Lucky Bloom", glyph: "✿", bgClass: "bg-[#10B981]" },
  spark: { label: "Sky Spark", glyph: "✦", bgClass: "bg-[#0EA5E9]" },
};

export const MAGNET_CATALOG: Array<{
  kind: WallMagnetKind;
  label: string;
  preview: string;
}> = [
  { kind: "mascot", label: "Couple Beans", preview: "♡" },
  { kind: "strawberry", label: "Sweet Berry", preview: "🍓" },
  { kind: "cassette", label: "Side-A Tape", preview: "📼" },
  { kind: "plane", label: "Paper Plane", preview: "✈" },
  { kind: "matcha", label: "Cozy Matcha", preview: "🍵" },
  { kind: "wax", label: "Wax Seal", preview: "✦" },
];

/** Extract readable opening text + sealed state from love letter content. */
export function getLetterPreview(
  content: unknown,
  maxLen = 72
): { text: string; isSealed: boolean } {
  if (!content) {
    return { text: "Wax-sealed note waiting to be opened", isSealed: true };
  }
  let raw = "";
  if (typeof content === "string") {
    const maybeTrimmed = content.trim();
    if (maybeTrimmed.startsWith("enc:")) {
      return { text: "Wax-sealed note waiting to be opened", isSealed: true };
    }
    if (maybeTrimmed.startsWith("[") || maybeTrimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(maybeTrimmed);
        return getLetterPreview(parsed, maxLen);
      } catch {
        raw = content;
      }
    } else {
      raw = content;
    }
  } else if (Array.isArray(content)) {
    const textObj = content.find(
      (item): item is { type?: string; value?: unknown } =>
        Boolean(item && typeof item === "object" && "type" in item && (item as { type?: string }).type === "text" && "value" in item)
    );
    if (textObj?.value) {
      raw = String(textObj.value);
    } else {
      raw = content
        .map((b) => {
          if (typeof b === "string") return b;
          if (b && typeof b === "object" && "value" in b) {
            return String((b as { value?: unknown }).value || "");
          }
          return "";
        })
        .join(" ");
    }
  } else if (typeof content === "object") {
    const obj = content as { content?: unknown; text?: unknown; blocks?: unknown };
    if (Array.isArray(obj.blocks)) {
      return getLetterPreview(obj.blocks, maxLen);
    }
    raw = String(obj.content || obj.text || "");
  }

  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (!trimmed || trimmed.startsWith("enc:")) {
    return { text: "Wax-sealed note waiting to be opened", isSealed: true };
  }
  return {
    text: trimmed.length > maxLen ? `${trimmed.slice(0, maxLen)}…` : trimmed,
    isSealed: false,
  };
}

/** Safely extract readable plain text from love letter content. */
export function getLetterExcerpt(content: unknown, maxLen = 72): string {
  return getLetterPreview(content, maxLen).text;
}

/** Guard against broken legacy placeholder paths like "canvas-default.png". */
export function isValidPhotoUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === "canvas-default.png" || trimmed === "/canvas-default.png") {
    return false;
  }
  return true;
}

/** Format ISO or YYYY-MM-DD dates safely without timezone off-by-one or "Invalid Date". */
export function formatWallDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const normalized =
    /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? `${dateStr}T00:00:00` : dateStr;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Deterministic paper & pin style for a moment ID if user hasn't customized it. */
export function defaultNoteStyle(id: string): {
  paper: WallPaperColor;
  charm: WallPinCharm;
} {
  const papers: WallPaperColor[] = ["butter", "blush", "mint", "sky", "lilac"];
  const charms: WallPinCharm[] = ["heart", "star", "moon", "clover", "spark"];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return {
    paper: papers[hash % papers.length],
    charm: charms[(hash >>> 3) % charms.length],
  };
}
