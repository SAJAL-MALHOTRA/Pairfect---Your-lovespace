export type CinemaSource =
  | {
      kind: "youtube";
      videoId: string;
      title: string;
      channel?: string;
      thumbnail?: string;
    }
  | {
      kind: "direct";
      url: string;
      title: string;
    }
  | {
      kind: "local";
      fileName: string;
      fileSize: number;
      title: string;
    };

export type CinemaPlaybackStatus = "idle" | "playing" | "paused" | "buffering";

export interface CinemaPlaybackAnchor {
  source: CinemaSource | null;
  status: CinemaPlaybackStatus;
  anchorMediaTime: number;
  anchorServerTime: number;
  playbackRate: number;
  updatedBy: string;
  updatedByName: string;
  seq: number;
}

export interface CinemaQueueItem {
  id: string;
  source: CinemaSource;
  addedBy: string;
  addedByName: string;
  addedAt: number;
}

export interface CinemaChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: number;
}

export type CinemaReactionType = "heart" | "popcorn" | "laugh" | "cry" | "clap";

export interface CinemaReactionEvent {
  id: string;
  type: CinemaReactionType;
  senderId: string;
  senderName: string;
  xPercent: number;
}

export interface CinemaActivityWhisper {
  id: string;
  text: string;
  createdAt: number;
}

export interface CinemaParticipant {
  clientId: string;
  displayName: string;
  isBuffering: boolean;
  localFileName: string | null;
  voiceActive: boolean;
  videoActive: boolean;
  joinedAt: number;
}

export const CINEMA_ROOM_CODE_LENGTH = 4;
const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCinemaRoomCode(): string {
  const bytes = new Uint8Array(CINEMA_ROOM_CODE_LENGTH);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join("");
}

/**
 * Derives a deterministic 4-character room code for a linked couple so both devices
 * automatically share the same room AND display a short, verifiable room code in the header.
 */
export function derivePairCinemaCode(pairId: string): string {
  const seed = `pairfect-cozy-cinema-v2:${pairId}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i * 31), 0x85ebca6b) >>> 0;
  }
  let code = "";
  for (let i = 0; i < CINEMA_ROOM_CODE_LENGTH; i++) {
    h1 = Math.imul(h1 ^ (h2 >>> 3), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (h1 >>> 5), 0x85ebca6b) >>> 0;
    code += ROOM_ALPHABET[((h1 ^ h2) >>> 0) % ROOM_ALPHABET.length];
  }
  return code;
}

export function normalizeCinemaRoomCode(raw: string): string | null {
  const clean = raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (clean.length < 4 || clean.length > 36) return null;
  return clean;
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  const match = trimmed.match(
    /(?:youtu\.be\/|(?:music\.|www\.|m\.)?youtube\.com\/(?:embed\/|v\/|live\/|shorts\/|watch\?v=|watch\?.+&v=))([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

export function parseCinemaInput(raw: string):
  | { ok: true; source: CinemaSource; needsMetaFetch: boolean }
  | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Paste a YouTube link or direct MP4/WebM video URL." };
  }

  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) {
    return {
      ok: true,
      needsMetaFetch: true,
      source: {
        kind: "youtube",
        videoId: ytId,
        title: "YouTube Video",
        thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      },
    };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Only http(s) video links are supported." };
    }
    const pathname = parsed.pathname.toLowerCase();
    const isDirectVideo =
      pathname.endsWith(".mp4") ||
      pathname.endsWith(".webm") ||
      pathname.endsWith(".mov") ||
      pathname.endsWith(".ogg") ||
      pathname.endsWith(".m4v");

    if (!isDirectVideo) {
      return {
        ok: false,
        error: "Paste a YouTube link or a direct .mp4 / .webm link (or use Local File Sync for movies on your device).",
      };
    }

    const fileSegment = decodeURIComponent(parsed.pathname.split("/").pop() || "Direct Video");
    return {
      ok: true,
      needsMetaFetch: false,
      source: {
        kind: "direct",
        url: parsed.toString(),
        title: fileSegment.replace(/\.[^.]+$/, ""),
      },
    };
  } catch {
    return {
      ok: false,
      error: "That doesn't look like a valid YouTube or video URL.",
    };
  }
}

/**
 * Computes exact expected playback position in seconds using the authoritative server-clock anchor.
 */
export function projectMediaTime(anchor: CinemaPlaybackAnchor, serverNowMs: number): number {
  if (!anchor.source) return 0;
  if (anchor.status !== "playing") {
    return Math.max(0, anchor.anchorMediaTime);
  }
  const elapsedSec = Math.max(0, (serverNowMs - anchor.anchorServerTime) / 1000);
  return Math.max(0, anchor.anchorMediaTime + elapsedSec * (anchor.playbackRate || 1));
}

export function formatCinemaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export interface CozyCinemaPick {
  id: string;
  title: string;
  channel: string;
  tag: string;
  videoId: string;
  thumbnail: string;
}

/** Curated embed-friendly cozy starter reels so couples can test the screening room in 1 click */
export const COZY_CINEMA_PICKS: CozyCinemaPick[] = [
  {
    id: "pick-lofi-rain",
    title: "Best of Lofi Hip Hop — Cozy Desk Mix",
    channel: "Lofi Girl",
    tag: "Cozy Ambience",
    videoId: "n61ULEU7CO0",
    thumbnail: "https://i.ytimg.com/vi/n61ULEU7CO0/mqdefault.jpg",
  },
  {
    id: "pick-big-buck",
    title: "Big Buck Bunny (4K Animated Short)",
    channel: "Blender Studio",
    tag: "Animated Short",
    videoId: "aqz-KE-bpKQ",
    thumbnail: "https://i.ytimg.com/vi/aqz-KE-bpKQ/mqdefault.jpg",
  },
  {
    id: "pick-spring",
    title: "Spring — Blender Open Movie",
    channel: "Blender Studio",
    tag: "Short Film",
    videoId: "WhWc3b3KhnY",
    thumbnail: "https://i.ytimg.com/vi/WhWc3b3KhnY/mqdefault.jpg",
  },
  {
    id: "pick-fireplace",
    title: "Crackling Fireplace & Rain Window",
    channel: "Cozy Room",
    tag: "Late Night",
    videoId: "L_LUpnjgPso",
    thumbnail: "https://i.ytimg.com/vi/L_LUpnjgPso/mqdefault.jpg",
  },
];
