"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import Image from "next/image";
import RoomLink from "@/components/ui/room-link";
import { showPress } from "@/components/ui/press-feedback";
import { WallPiece } from "./wall-piece";
import styles from "./wall-controls.module.css";
import {
  Camera,
  LayoutGrid,
  Loader2,
  Pencil,
  Magnet,
  Plus,
  Coffee,
  Cherry,
  Heart,
  Send,
  Search,
  Shuffle,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import {
  CameraDuoStrokeIcon,
  HeartDuoStrokeIcon,
} from "@pikaicons/core-free";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { EncryptedMemoryImage } from "@/components/ui/encrypted-memory-image";
import { playWallSound } from "@/lib/shared-wall/sound";
import {
  decryptText,
  fetchTransportPairKey,
  resolvePairKey,
} from "@/lib/crypto/e2ee";
import {
  MemoryEditorModal,
  MemoryLightboxModal,
  PhotoStripEditorModal,
  type MemorySavePayload,
} from "@/components/shared-wall/memory-wall-modals";
import {
  MAGNET_CATALOG,
  PAPER_STOCKS,
  PIN_CHARMS,
  defaultNoteStyle,
  formatWallDate,
  getLetterPreview,
  isValidPhotoUrl,
  type PinPosition,
  type SharedWallLetter,
  type SharedWallMoment,
  type SharedWallPhotoStrip,
  type UnifiedWallItem,
  type WallBoardState,
  type WallFilter,
  type WallMagnetItem,
  type WallMagnetKind,
  type WallPaperColor,
  type WallPinCharm,
  type WallViewMode,
} from "@/lib/shared-wall/types";

const BOARD_STORAGE_PREFIX = "pairfect_shared_wall_v1_";

function isPrivateStorageKey(url: string | null | undefined): url is string {
  return Boolean(
    url &&
      !url.startsWith("http://") &&
      !url.startsWith("https://") &&
      !url.startsWith("data:") &&
      !url.startsWith("blob:") &&
      !url.startsWith("/")
  );
}

async function compressImageForWall(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const maxEdge = 1600;
      const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.86)
      );
      return blob || file;
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}

function createNewMagnet(kind: WallMagnetKind, w: number): WallMagnetItem {
  return {
    id: `mag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind,
    x: Math.max(18, Math.min(w - 124, Math.round(w / 2 - 32 + (Math.random() * 120 - 60)))),
    y: 78 + Math.round(Math.random() * 120),
    rotate: Number((Math.random() * 14 - 7).toFixed(1)),
  };
}
const VIEW_PREF_KEY = "pairfect_shared_wall_view";

const CARD_APPROX_HEIGHT: Record<UnifiedWallItem["type"], number> = {
  photo: 328,
  letter: 250,
  moment: 306,
};

function parseBoardStatePayload(raw: unknown): WallBoardState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const parsed = raw as Partial<WallBoardState>;
  const positions =
    parsed.positions && typeof parsed.positions === "object" && !Array.isArray(parsed.positions)
      ? parsed.positions
      : {};
  const magnets = Array.isArray(parsed.magnets) ? parsed.magnets : [];
  const updatedAt =
    typeof parsed.updatedAt === "number" && Number.isFinite(parsed.updatedAt)
      ? parsed.updatedAt
      : undefined;
  return { positions, magnets, ...(updatedAt !== undefined ? { updatedAt } : {}) };
}

function isMissingLayoutSchemaError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const code = error.code || "";
  const msg = (error.message || "").toLowerCase();
  return (
    code === "42883" ||
    code === "42703" ||
    code === "PGRST202" ||
    code === "PGRST204" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the function") ||
    msg.includes("schema cache")
  );
}

function mergeBoardStates(local: WallBoardState, remote: WallBoardState | null): {
  merged: WallBoardState;
  shouldPushLocal: boolean;
} {
  if (!remote) return { merged: local, shouldPushLocal: false };
  const localHasData = Object.keys(local.positions).length > 0 || local.magnets.length > 0;
  const remoteHasData = Object.keys(remote.positions).length > 0 || remote.magnets.length > 0;

  if (!remoteHasData && localHasData) {
    return { merged: local, shouldPushLocal: true };
  }
  if (!localHasData && remoteHasData) {
    return { merged: remote, shouldPushLocal: false };
  }

  const localTs = local.updatedAt ?? 0;
  const remoteTs = remote.updatedAt ?? 0;
  if (remoteTs >= localTs) {
    return {
      merged: {
        positions: { ...local.positions, ...remote.positions },
        magnets: remote.magnets,
        updatedAt: remoteTs || localTs || Date.now(),
      },
      shouldPushLocal: false,
    };
  }
  return {
    merged: {
      positions: { ...remote.positions, ...local.positions },
      magnets: local.magnets,
      updatedAt: localTs,
    },
    shouldPushLocal: true,
  };
}

function readBoardState(pairId: string): WallBoardState {
  if (typeof window === "undefined") return { positions: {}, magnets: [] };
  try {
    const raw = window.localStorage.getItem(`${BOARD_STORAGE_PREFIX}${pairId}`);
    if (!raw) return { positions: {}, magnets: [] };
    return parseBoardStatePayload(JSON.parse(raw)) ?? { positions: {}, magnets: [] };
  } catch {
    return { positions: {}, magnets: [] };
  }
}

function writeBoardState(pairId: string, state: WallBoardState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${BOARD_STORAGE_PREFIX}${pairId}`,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota errors
  }
}

// Allow for the grip, tilt and wrapped previews without giving a two-line
// note the same row height as a full photo strip.
function rowTops(items: UnifiedWallItem[], columns: number, gap: number) {
  const tops: number[] = [];
  let bottom = 0;
  items.forEach((item, index) => {
    const row = Math.floor(index / columns);
    if (index % columns === 0) tops.push(bottom);
    let height = CARD_APPROX_HEIGHT[item.type];
    if (item.type === "moment" && !isValidPhotoUrl(item.data.photo_url)) {
      const lines = Math.min(6, Math.ceil((item.data.description?.length ?? 0) / 21));
      const titleLines = Math.min(3, Math.ceil((item.data.title?.length ?? 0) / 11));
      height = 124 + lines * 23 + Math.max(0, titleLines - 2) * 21;
    }
    bottom = Math.max(bottom, tops[row] + height + gap);
  });
  return tops;
}

function computeTidyPositions(
  items: UnifiedWallItem[],
  existing: Record<string, PinPosition>,
  boardW: number
): Record<string, PinPosition> {
  const safeW = Math.max(280, boardW);
  const cols = Math.max(1, Math.min(4, Math.floor((safeW - 32) / 228)));
  const rows = rowTops(items, cols, 60);
  const paddingX = 20;
  const colW = Math.floor((safeW - paddingX * 2) / cols);
  const next: Record<string, PinPosition> = { ...existing };

  items.forEach((item, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const cardW = item.type === "photo" ? 210 : 216;
    const centeredOffset = Math.max(0, Math.floor((colW - cardW) / 2));
    const prev = existing[item.id];
    next[item.id] = {
      x: Math.max(12, paddingX + col * colW + centeredOffset),
      y: 58 + rows[row],
      rotate: 0,
      paper: prev?.paper,
      charm: prev?.charm,
    };
  });
  return next;
}

function computeScatteredPositions(
  items: UnifiedWallItem[],
  existing: Record<string, PinPosition>,
  boardW: number
): Record<string, PinPosition> {
  const safeW = Math.max(280, boardW);
  const cols = safeW >= 900 ? 3 : safeW >= 540 ? 2 : 1;
  const rows = rowTops(items, cols, 78);
  const paddingX = 18;
  const colW = Math.floor((safeW - paddingX * 2) / cols);
  const next: Record<string, PinPosition> = { ...existing };

  items.forEach((item, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const cardW = 216;
    const maxX = Math.max(12, safeW - cardW - 14);
    const jitterX = Math.round(((index * 37) % 34) - 17);
    const jitterY = ((index * 53) % 12) - 5;
    const tilt = Number((((index * 19) % 9) - 4).toFixed(1));
    const baseX = paddingX + col * colW + Math.max(0, Math.floor((colW - cardW) / 2));
    const prev = existing[item.id];
    next[item.id] = {
      x: Math.max(12, Math.min(maxX, baseX + jitterX)),
      y: Math.max(58, 66 + rows[row] + jitterY),
      rotate: tilt,
      paper: prev?.paper,
      charm: prev?.charm,
    };
  });
  return next;
}

function MagnetArtwork({ kind }: { kind: WallMagnetKind }) {
  if (kind === "mascot" || kind === "cassette") {
    return (
      <Image alt="" draggable={false} width={64} height={56} unoptimized
        src={kind === "mascot" ? "/keepsakes/hug.webp" : "/keepsakes/cassette.webp"}
        className="w-16 h-14 object-contain" />
    );
  }
  const Icon = { plane: Send, strawberry: Cherry, matcha: Coffee, wax: Heart }[kind];
  return (
    <span className={styles.magnet} data-kind={kind}>
      <Icon size={21} aria-hidden="true" />
    </span>
  );
}

function OpenMemory({ item, inspect }: {
  item: UnifiedWallItem;
  inspect: (item: UnifiedWallItem) => void;
}) {
  if (item.type === "letter") {
    return (
      <Link data-open draggable={false} className={styles.open}
        href={`/love-letter?id=${encodeURIComponent(item.data.id)}`}
        aria-label={`Open letter from ${formatWallDate(item.data.sent_at || item.data.created_at)}`}
        onPointerDownCapture={showPress} />
    );
  }
  const name = item.type === "photo" ? item.data.caption || "photo strip" : item.data.title;
  return (
    <button data-open type="button" className={styles.open} aria-label={`Open ${name}`}
      onPointerDownCapture={showPress} onClick={() => inspect(item)} />
  );
}

export function SharedWallView(props: { initialView?: WallViewMode }) {
  const { user, pair } = useAuth();
  // Discard open previews, draft controls and pending reads on an identity change.
  return <PairWall key={`${user?.id}:${pair?.id}`} {...props} />;
}

function PairWall({
  initialView,
}: {
  initialView?: WallViewMode;
}) {
  const searchParams = useSearchParams();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { user, pair, partner, profile, loading } = useAuth();
  const pairId = pair?.id ?? null;
  const userId = user?.id ?? null;
  const supabase = useMemo(() => createClient(), []);

  const [items, setItems] = useState<UnifiedWallItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const qpView = searchParams.get("view");
  const [preferredView, setPreferredView] = useState<WallViewMode>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = window.localStorage.getItem(VIEW_PREF_KEY);
        if (saved === "archive" || saved === "board") return saved;
      } catch {}
    }
    return "board";
  });
  const viewMode = qpView === "archive" || qpView === "board" ? qpView : initialView ?? preferredView;

  const [activeFilter, setActiveFilter] = useState<WallFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Pinboard layout & magnets
  const boardRef = useRef<HTMLDivElement>(null);
  const [boardWidth, setBoardWidth] = useState(880);
  const [boardState, setBoardState] = useState<WallBoardState>({
    positions: {},
    magnets: [],
  });
  const [partnerOnWall, setPartnerOnWall] = useState(false);

  // Add / Edit Memory modal (supports photo memories & sticky notes)
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [editingMoment, setEditingMoment] = useState<SharedWallMoment | null>(null);
  const [editorPaper, setEditorPaper] = useState<WallPaperColor>("butter");
  const [editorCharm, setEditorCharm] = useState<WallPinCharm>("heart");
  const [savingMemory, setSavingMemory] = useState(false);

  // Edit Photo Strip modal
  const [editingStrip, setEditingStrip] = useState<SharedWallPhotoStrip | null>(null);
  const [savingStrip, setSavingStrip] = useState(false);

  // Full-view Lightbox preview
  const [inspectingItem, setInspectingItem] = useState<UnifiedWallItem | null>(null);

  // Magnet tray popover
  const [isMagnetMenuOpen, setIsMagnetMenuOpen] = useState(false);
  const magnetMenuRef = useRef<HTMLDivElement>(null);

  // Delete confirmation (photo strips OR moments/notes)
  const [pendingDelete, setPendingDelete] = useState<UnifiedWallItem | null>(
    null
  );
  const [deletingItem, setDeletingItem] = useState(false);

  const magnetButtonRef = useRef<HTMLButtonElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const remoteLayoutSupportedRef = useRef<boolean | null>(null);
  const remoteSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Measure pinboard width responsively
  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => setBoardWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, fetching, items.length]);

  // Close magnet popover on outside click or Escape
  useEffect(() => {
    if (!isMagnetMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (
        magnetMenuRef.current &&
        !magnetMenuRef.current.contains(e.target as Node)
      ) {
        setIsMagnetMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMagnetMenuOpen(false);
        magnetButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [isMagnetMenuOpen]);



  useEffect(() => {
    remoteLayoutSupportedRef.current = null;
    return () => {
      if (remoteSaveTimerRef.current) {
        clearTimeout(remoteSaveTimerRef.current);
        remoteSaveTimerRef.current = null;
      }
    };
  }, [pairId]);

  const scheduleRemoteLayoutSave = useCallback(
    (targetPairId: string, stateToSave: WallBoardState) => {
      if (remoteLayoutSupportedRef.current === false) return;
      if (remoteSaveTimerRef.current) {
        clearTimeout(remoteSaveTimerRef.current);
      }
      remoteSaveTimerRef.current = setTimeout(() => {
        remoteSaveTimerRef.current = null;
        void (async () => {
          try {
            const { error } = await supabase.rpc("save_pair_wall_layout", {
              p_pair_id: targetPairId,
              p_layout: stateToSave,
            });
            if (error) {
              if (isMissingLayoutSchemaError(error)) {
                remoteLayoutSupportedRef.current = false;
              }
            } else {
              remoteLayoutSupportedRef.current = true;
            }
          } catch {
            // Silently keep localStorage layout if remote RPC is not yet deployed
          }
        })();
      }, 800);
    },
    [supabase]
  );

  const fetchRemoteWallLayout = useCallback(
    async (targetPairId: string): Promise<WallBoardState | null> => {
      if (remoteLayoutSupportedRef.current === false) return null;
      try {
        const { data, error } = await supabase.rpc("get_pair_wall_layout", {
          p_pair_id: targetPairId,
        });
        if (!error) {
          remoteLayoutSupportedRef.current = true;
          return parseBoardStatePayload(data);
        }
        if (isMissingLayoutSchemaError(error)) {
          // Fallback read directly from pairs.wall_layout in case only the column exists
          const direct = await supabase
            .from("pairs")
            .select("wall_layout")
            .eq("id", targetPairId)
            .maybeSingle();
          if (direct.error) {
            if (isMissingLayoutSchemaError(direct.error)) {
              remoteLayoutSupportedRef.current = false;
            }
            return null;
          }
          return parseBoardStatePayload(direct.data?.wall_layout);
        }
      } catch {
        // Silent graceful fallback to localStorage
      }
      return null;
    },
    [supabase]
  );

  const persistBoardState = useCallback(
    (updater: (prev: WallBoardState) => WallBoardState, broadcast = true) => {
      setBoardState((prev) => {
        const rawNext = updater(prev);
        const next: WallBoardState = { ...rawNext, updatedAt: Date.now() };
        if (pairId) {
          writeBoardState(pairId, next);
          if (broadcast) {
            channelRef.current?.send({
              type: "broadcast",
              event: "wall-layout",
              payload: { state: next, senderId: userId },
            });
            scheduleRemoteLayoutSave(pairId, next);
          }
        }
        return next;
      });
    },
    [pairId, userId, scheduleRemoteLayoutSave]
  );

  const [wallError, setWallError] = useState(false);
  const inviteCode = pair?.invite_code;
  const loadMemories = useCallback(async () => {
    if (!pairId) return;
    try {
      const load = async (table: string, columns: string, date = "created_at") => {
        const rows = [];
        for (let offset = 0; ; offset += 100) {
          const { data, error } = await supabase.from(table).select(columns).eq("pair_id", pairId)
            .order(date, { ascending: false }).order("id").range(offset, offset + 99);
          if (error) throw error;
          rows.push(...data);
          if (data.length < 100) return rows;
        }
      };
      const loadLettersApi = async (): Promise<SharedWallLetter[]> => {
        try {
          const res = await fetch(`/api/love-letters?pairId=${encodeURIComponent(pairId)}`, { cache: "no-store" });
          const json = await res.json().catch(() => null);
          return res.ok && Array.isArray(json) ? (json as SharedWallLetter[]) : [];
        } catch {
          return [];
        }
      };
      const [momentsRes, stripsRes, lettersRes, remoteLayout] = await Promise.all([
        load("shared_moments", "*"), load("photo_strips", "*, photo_strip_images(*)"),
        loadLettersApi(),
        fetchRemoteWallLayout(pairId),
      ]);
      setWallError(false);

      const unified: UnifiedWallItem[] = [];

      if (momentsRes) {
        (momentsRes as SharedWallMoment[]).forEach((m) => {
          const ts = new Date(m.created_at).getTime();
          unified.push({
            id: `m_${m.id}`,
            dbId: m.id,
            type: "moment",
            sortDate: Number.isNaN(ts) ? 0 : ts,
            data: m,
            searchString: `${m.title || ""} ${m.description || ""}`.toLowerCase(),
          });
        });
      }

      if (stripsRes) {
        (stripsRes as SharedWallPhotoStrip[]).forEach((s) => {
          const ts = new Date(s.created_at).getTime();
          unified.push({
            id: `p_${s.id}`,
            dbId: s.id,
            type: "photo",
            sortDate: Number.isNaN(ts) ? 0 : ts,
            data: s,
            searchString: `${s.title || ""} ${s.caption || ""} photo strip`.toLowerCase(),
          });
        });
      }

      if (lettersRes) {
        const hasLegacyEncrypted = (lettersRes as SharedWallLetter[]).some(
          (l) => typeof l.content === "string" && l.content.startsWith("enc:v1:")
        );
        const vaultKey = hasLegacyEncrypted
          ? await resolvePairKey(pairId, inviteCode).catch(() => null)
          : null;
        const nowMs = Date.now();
        let healedTransportKey: CryptoKey | null = null;
        let transportChecked = false;
        const resolvedLetters = await Promise.all(
          (lettersRes as SharedWallLetter[]).map(async (l) => {
            const unsealAt = l.unseal_at;
            const isFutureLocked = Boolean(
              unsealAt && Date.parse(unsealAt) > nowMs && l.sender_id !== userId
            );
            if (isFutureLocked) {
              return { ...l, content: null };
            }
            if (typeof l.content === "string" && l.content.startsWith("enc:v1:")) {
              if (vaultKey) {
                try {
                  const decrypted = await decryptText(l.content.slice(7), vaultKey);
                  return { ...l, content: decrypted };
                } catch {
                  // Fall through to transport key check
                }
              }
              if (!transportChecked) {
                transportChecked = true;
                healedTransportKey = await fetchTransportPairKey(pairId, inviteCode).catch(() => null);
              }
              if (healedTransportKey) {
                try {
                  const decrypted = await decryptText(l.content.slice(7), healedTransportKey);
                  return { ...l, content: decrypted };
                } catch {
                  // Keep sealed fallback if legacy key doesn't match
                }
              }
            }
            return l;
          })
        );

        resolvedLetters.forEach((l) => {
          const dateVal = l.sent_at || l.created_at || "";
          const ts = dateVal ? new Date(dateVal).getTime() : 0;
          const preview = getLetterPreview(l.content, 120);
          unified.push({
            id: `l_${l.id}`,
            dbId: l.id,
            type: "letter",
            sortDate: Number.isNaN(ts) ? 0 : ts,
            data: l,
            searchString: `letter love letter ${preview.isSealed ? "" : preview.text}`.toLowerCase(),
          });
        });
      }

      unified.sort((a, b) => b.sortDate - a.sortDate);
      setItems(unified);

      // Hydrate saved pin layout (merging server + localStorage by updatedAt) & seed new keepsakes
      const localSaved = readBoardState(pairId);
      const { merged: saved, shouldPushLocal } = mergeBoardStates(localSaved, remoteLayout);
      const missingItems = unified.filter((u) => !saved.positions[u.id]);
      if (missingItems.length > 0) {
        const w = boardRef.current?.clientWidth || Math.min(860, window.innerWidth - 66);
        const seeded = computeScatteredPositions(unified, saved.positions, w);
        const mergedPositions: Record<string, PinPosition> = {
          ...seeded,
          ...saved.positions,
        };
        const nextState: WallBoardState = {
          positions: mergedPositions,
          magnets: saved.magnets,
          updatedAt: saved.updatedAt ?? Date.now(),
        };
        setBoardState(nextState);
        writeBoardState(pairId, nextState);
        if (shouldPushLocal) scheduleRemoteLayoutSave(pairId, nextState);
      } else {
        setBoardState(saved);
        writeBoardState(pairId, saved);
        if (shouldPushLocal) scheduleRemoteLayoutSave(pairId, saved);
      }
    } catch (err) {
      setWallError(true);
      console.error("Shared Wall fetch error:", err);
      toast.error("Couldn't load your Shared Wall right now.");
    } finally {
      setFetching(false);
    }
  }, [pairId, inviteCode, supabase, userId, fetchRemoteWallLayout, scheduleRemoteLayoutSave]);

  useEffect(() => {
    if (!pairId || loading) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadMemories();
    });
    return () => {
      cancelled = true;
    };
  }, [pairId, loading, loadMemories]);

  // Live Realtime Presence + Board Sync between both partners
  useEffect(() => {
    if (!pair?.id || !user?.id) return;

    const ch = supabase.channel(`shared-wall-${pair.id}`, {
      config: { presence: { key: user.id } },
    });

    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      const others = Object.keys(state).filter((k) => k !== user.id);
      setPartnerOnWall(others.length > 0);
    })
      .on(
        "broadcast",
        { event: "wall-layout" },
        ({ payload }: { payload?: { state?: WallBoardState; senderId?: string } }) => {
          if (!payload?.state || payload.senderId === user.id) return;
          setBoardState(payload.state);
          writeBoardState(pair.id, payload.state);
        }
      )
      .on(
        "broadcast",
        { event: "wall-refresh" },
        ({ payload }: { payload?: { senderId?: string } }) => {
          if (payload?.senderId === user.id) return;
          void loadMemories();
        }
      )
      .subscribe((status: string) => {
        if (status === "SUBSCRIBED") {
          void ch.track({ online_at: new Date().toISOString() });
        }
      });

    channelRef.current = ch;
    return () => {
      channelRef.current = null;
      setPartnerOnWall(false);
      supabase.removeChannel(ch);
    };
  }, [pair?.id, user?.id, supabase, loadMemories]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeFilter === "photos" && item.type !== "photo") return false;
      if (activeFilter === "letters" && item.type !== "letter") return false;
      if (activeFilter === "moments" && item.type !== "moment") return false;
      if (searchQuery.trim()) {
        return item.searchString.includes(searchQuery.trim().toLowerCase());
      }
      return true;
    });
  }, [items, activeFilter, searchQuery]);

  // Search and narrow screens use a temporary layout. Neither can rewrite the
  // couple's board just because someone opened it on a different device.
  const filtering = activeFilter !== "all" || Boolean(searchQuery.trim());
  const needsFit = items.some(item => {
    const width = item.type === "photo" ? 208
      : item.type === "moment" && !isValidPhotoUrl(item.data.photo_url) ? 214 : 216;
    return (boardState.positions[item.id]?.x ?? 0) + width + 12 > boardWidth;
  });
  const displayPositions = useMemo(() => (
    filtering || needsFit
      ? computeTidyPositions(filteredItems, boardState.positions, boardWidth)
      : boardState.positions
  ), [filtering, needsFit, filteredItems, boardState.positions, boardWidth]);

  const dynamicBoardHeight = useMemo(() => {
    let bottom = filteredItems.length ? 460 : 310;
    for (const item of filteredItems) {
      const pos = displayPositions[item.id];
      if (pos) bottom = Math.max(bottom, pos.y + CARD_APPROX_HEIGHT[item.type] + 72);
    }
    if (!filtering) {
      for (const magnet of boardState.magnets) bottom = Math.max(bottom, magnet.y + 110);
    }
    return bottom;
  }, [filteredItems, displayPositions, filtering, boardState.magnets]);

  const handleSwitchView = (next: WallViewMode) => {
    setIsMagnetMenuOpen(false);
    setPreferredView(next);
    const url = new URL(window.location.href);
    url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
    try {
      window.localStorage.setItem(VIEW_PREF_KEY, next);
    } catch {}
  };

  const finishArrangement = () => {
    if (boardRef.current) delete boardRef.current.dataset.arranging;
  };

  const handleTidyWall = () => {
    if (boardRef.current && !prefersReducedMotion) boardRef.current.dataset.arranging = "";
    playWallSound("chime", soundEnabled);
    const w = boardRef.current?.clientWidth || boardWidth;
    persistBoardState((prev) => ({
      ...prev,
      positions: computeTidyPositions(filteredItems, prev.positions, w),
    }));
    // The pins moving into place provide the confirmation.
  };

  const handleScatterWall = () => {
    if (boardRef.current && !prefersReducedMotion) boardRef.current.dataset.arranging = "";
    playWallSound("chime", soundEnabled);
    const w = boardRef.current?.clientWidth || boardWidth;
    persistBoardState((prev) => ({
      ...prev,
      positions: computeScatteredPositions(filteredItems, prev.positions, w),
    }));
  };

  const handleAddMagnet = (kind: WallMagnetKind) => {
    playWallSound("pop", soundEnabled);
    const w = boardRef.current?.clientWidth || boardWidth;
    const newMagnet = createNewMagnet(kind, w);
    persistBoardState((prev) => ({
      ...prev,
      magnets: [...prev.magnets, newMagnet],
    }));
    setIsMagnetMenuOpen(false);
    magnetButtonRef.current?.focus();
  };

  const handleRemoveMagnet = (id: string) => {
    playWallSound("peel", soundEnabled);
    persistBoardState((prev) => ({
      ...prev,
      magnets: prev.magnets.filter((m) => m.id !== id),
    }));
  };

  const openCreateMemoryModal = () => {
    playWallSound("pop", soundEnabled);
    setEditingMoment(null);
    setEditorPaper("butter");
    setEditorCharm("heart");
    setMemoryModalOpen(true);
  };

  const openEditItem = (item: UnifiedWallItem) => {
    if (item.type === "photo") {
      setEditingStrip(item.data);
      return;
    }
    if (item.type === "moment") {
      const pos = boardState.positions[item.id];
      const fallback = defaultNoteStyle(item.id);
      setEditingMoment(item.data);
      setEditorPaper(pos?.paper ?? fallback.paper);
      setEditorCharm(pos?.charm ?? fallback.charm);
      setMemoryModalOpen(true);
    }
  };

  const handleSaveMemory = async (payload: MemorySavePayload) => {
    if (!pair?.id || !user?.id || savingMemory) return;
    setSavingMemory(true);

    const isEdit = Boolean(payload.existingMoment);
    const momentId = payload.existingMoment?.id || crypto.randomUUID();
    const oldPhotoUrl = payload.existingMoment?.photo_url || null;
    let nextPhotoUrl: string | null = payload.removeExistingPhoto ? null : oldPhotoUrl;
    let newlyUploadedPath: string | null = null;

    try {
      // Compress and upload photo — server encrypts seamlessly with AES-256-GCM.
      if (payload.photoFile) {
        const compressed = await compressImageForWall(payload.photoFile);
        const formData = new FormData();
        formData.append("file", compressed, "memory.jpg");
        formData.append("pairId", pair.id);
        formData.append("momentId", momentId);
        const uploadRes = await fetch("/api/memories/photo", {
          method: "POST",
          body: formData,
        });
        const uploadJson = await uploadRes.json().catch(() => null);
        if (!uploadRes.ok || !uploadJson?.path) {
          throw new Error(uploadJson?.error || "Could not upload photo.");
        }
        newlyUploadedPath = uploadJson.path;
        nextPhotoUrl = uploadJson.path;
      }

      const cleanDesc = payload.description.trim();
      const cleanTitle =
        payload.title.trim() ||
        (nextPhotoUrl ? "A moment together" : `Note from ${profile?.display_name || "You"}`);
      const cleanDate =
        /^\d{4}-\d{2}-\d{2}$/.test(payload.momentDate)
          ? payload.momentDate
          : new Date().toISOString().split("T")[0];

      let savedRow: SharedWallMoment;
      if (isEdit && payload.existingMoment) {
        const { data: updated, error } = await supabase
          .from("shared_moments")
          .update({
            title: cleanTitle,
            description: cleanDesc || null,
            photo_url: nextPhotoUrl,
            moment_date: cleanDate,
          })
          .eq("id", momentId)
          .eq("pair_id", pair.id)
          .select("*")
          .single();

        if (error || !updated) {
          throw error || new Error("Could not update memory.");
        }
        savedRow = updated as SharedWallMoment;
      } else {
        const { data: inserted, error } = await supabase
          .from("shared_moments")
          .insert({
            id: momentId,
            pair_id: pair.id,
            created_by: user.id,
            title: cleanTitle,
            description: cleanDesc || null,
            photo_url: nextPhotoUrl,
            moment_date: cleanDate,
          })
          .select("*")
          .single();

        if (error || !inserted) {
          throw error || new Error("Could not save memory.");
        }
        savedRow = inserted as SharedWallMoment;
      }

      // Clean up replaced/removed private photo AFTER DB commit succeeds
      if (
        isEdit &&
        oldPhotoUrl &&
        oldPhotoUrl !== nextPhotoUrl &&
        isPrivateStorageKey(oldPhotoUrl)
      ) {
        void supabase.storage.from("memories").remove([oldPhotoUrl]).catch(() => {});
      }

      const unifiedId = `m_${savedRow.id}`;
      const updatedItem: UnifiedWallItem = {
        id: unifiedId,
        dbId: savedRow.id,
        type: "moment",
        sortDate: new Date(savedRow.created_at).getTime(),
        data: savedRow,
        searchString: `${savedRow.title} ${savedRow.description || ""}`.toLowerCase(),
      };

      if (isEdit) {
        setItems((prev) =>
          prev.map((item) => (item.id === unifiedId ? updatedItem : item))
        );
        persistBoardState((prev) => {
          const existingPos = prev.positions[unifiedId];
          if (!existingPos) return prev;
          return {
            ...prev,
            positions: {
              ...prev.positions,
              [unifiedId]: {
                ...existingPos,
                paper: payload.paper,
                charm: payload.charm,
              },
            },
          };
        });
      } else {
        setActiveFilter("all");
        setSearchQuery("");
        const w = boardRef.current?.clientWidth || Math.min(boardWidth, window.innerWidth - 66);
        const spawnX = Math.max(
          16,
          Math.min(
            Math.max(16, w - 230),
            Math.round((w - 216) / 2 + (Math.random() * 64 - 32))
          )
        );
        const spawnY = 74 + Math.round(Math.random() * 64);
        const spawnRotate = Number((Math.random() * 7 - 3.5).toFixed(1));

        setItems((prev) => [updatedItem, ...prev]);
        persistBoardState((prev) => ({
          ...prev,
          positions: {
            ...prev.positions,
            [unifiedId]: {
              x: spawnX,
              y: spawnY,
              rotate: spawnRotate,
              paper: payload.paper,
              charm: payload.charm,
            },
          },
        }));
      }

      channelRef.current?.send({
        type: "broadcast",
        event: "wall-refresh",
        payload: { senderId: user.id },
      });

      playWallSound("pop", soundEnabled);
      setMemoryModalOpen(false);
      setEditingMoment(null);
      toast.success(isEdit ? "Memory updated!" : "Pinned to your Shared Wall!");
    } catch (err) {
      if (newlyUploadedPath) {
        void supabase.storage.from("memories").remove([newlyUploadedPath]).catch(() => {});
      }
      console.error("Save memory error:", err);
      toast.error(
        isEdit
          ? "Couldn't save your changes right now. Please try again."
          : "Couldn't pin your memory right now. Please try again."
      );
    } finally {
      setSavingMemory(false);
    }
  };

  const handleSavePhotoStrip = async (
    stripId: string,
    caption: string,
    frameColor: string
  ) => {
    if (!pair?.id || !user?.id || savingStrip) return;
    setSavingStrip(true);
    try {
      const { data: updated, error } = await supabase
        .from("photo_strips")
        .update({
          caption: caption || null,
          frame_color: frameColor || "#FFFFFF",
        })
        .eq("id", stripId)
        .eq("pair_id", pair.id)
        .select("*, photo_strip_images(*)")
        .single();

      if (error || !updated) {
        throw error || new Error("Could not update photo strip.");
      }

      const row = updated as SharedWallPhotoStrip;
      const unifiedId = `p_${row.id}`;
      setItems((prev) =>
        prev.map((item) =>
          item.id === unifiedId && item.type === "photo"
            ? {
                ...item,
                data: row,
                searchString: `${row.title || ""} ${row.caption || ""} photo strip`.toLowerCase(),
              }
            : item
        )
      );

      channelRef.current?.send({
        type: "broadcast",
        event: "wall-refresh",
        payload: { senderId: user.id },
      });

      playWallSound("snap", soundEnabled);
      setEditingStrip(null);
      toast.success("Photo strip updated!");
    } catch (err) {
      console.error("Update photo strip error:", err);
      toast.error("Couldn't update that photo strip right now.");
    } finally {
      setSavingStrip(false);
    }
  };

  const executeDeleteItem = async () => {
    if (!pendingDelete || deletingItem) return;
    setDeletingItem(true);

    try {
      if (pendingDelete.type === "photo") {
        const imgs = pendingDelete.data.photo_strip_images || [];
        const storagePaths = imgs
          .map((img) => img.url)
          .filter((u) => isPrivateStorageKey(u));
        if (storagePaths.length > 0) {
          const { error } = await supabase.storage.from("memories").remove(storagePaths);
          if (error) throw error;
        }
        const { error } = await supabase
          .from("photo_strips")
          .delete()
          .eq("id", pendingDelete.dbId);
        if (error) throw error;
      } else if (pendingDelete.type === "moment") {
        const photoUrl = pendingDelete.data.photo_url;
        const { error } = await supabase
          .from("shared_moments")
          .delete()
          .eq("id", pendingDelete.dbId);
        if (error) throw error;
        if (isPrivateStorageKey(photoUrl)) {
          void supabase.storage.from("memories").remove([photoUrl]).catch(() => {});
        }
      }

      const removedId = pendingDelete.id;
      setItems((prev) => prev.filter((item) => item.id !== removedId));
      persistBoardState((prev) => {
        const nextPositions = { ...prev.positions };
        delete nextPositions[removedId];
        return { ...prev, positions: nextPositions };
      });
      channelRef.current?.send({
        type: "broadcast",
        event: "wall-refresh",
        payload: { senderId: user?.id },
      });
      playWallSound("peel", soundEnabled);
      toast.success(
        pendingDelete.type === "photo"
          ? "Photo strip removed from your Shared Wall."
          : "Removed from your Shared Wall."
      );
      setPendingDelete(null);
    } catch (err) {
      console.error("Shared Wall delete error:", err);
      toast.error("Couldn't remove that keepsake. Please try again.");
    } finally {
      setDeletingItem(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg)] sanctuary-page-pane">
        <Navigation />
        <Loader2 className="w-5 h-5 text-[var(--burgundy)] animate-spin" />
      </div>
    );
  }

  if (!pair) {
    return (
      <UnpairedPrompt
        title="Your Shared Wall"
        description="Connect with your partner to pin love notes, photostrips, magnets, and keepsakes on your living Shared Wall."
      />
    );
  }

  const partnerName = partner?.display_name || "Your partner";
  const clearFilters = () => {
    setSearchQuery("");
    setActiveFilter("all");
  };
  const emptyWall = (
    <div className={styles.empty}>
      <h2>{filtering ? "No matches" : "Your first memory"}</h2>
      <p>{filtering ? "Try a different search or show everything." : "Pin a note, a photo or a moment you want to remember."}</p>
      {filtering ? (
        <button type="button" onClick={clearFilters} onPointerDownCapture={showPress}>Clear filters</button>
      ) : (
        <div>
          <button type="button" onClick={openCreateMemoryModal} onPointerDownCapture={showPress}>Add your first memory</button>
          <RoomLink href={viewMode === "board" ? "/photo-booth" : "/love-letter"}>
            {viewMode === "board" ? "Take a photo strip" : "Write a letter"}
          </RoomLink>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-dvh bg-[var(--bg)] flex flex-col items-center sanctuary-page-pane">
      <Navigation />

      <main
        id="main-content"
        tabIndex={-1}
        className={styles.main}
      >
        <header className={styles.header}>
          <div>
            <h1>Shared Wall</h1>
            {partnerOnWall && <p role="status">{partnerName} is here</p>}
          </div>
          <button type="button" className={styles.add} onPointerDownCapture={showPress} onClick={openCreateMemoryModal}>
            <Plus size={18} aria-hidden /> Add memory
          </button>
        </header>
        <div className={styles.controls}>
          <div role="group" aria-label="Wall view" className={styles.views}>
            {(["board", "archive"] as const).map(mode => (
              <button key={mode} type="button" aria-pressed={viewMode === mode}
                onPointerDownCapture={showPress} onClick={() => handleSwitchView(mode)}>
                {mode === "board" ? "Pinboard" : "Archive"}
              </button>
            ))}
          </div>
          <div className={styles.find}>
            <label>
              <Search size={17} aria-hidden />
              <input type="search" placeholder="Search wall" aria-label="Search wall"
                value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </label>
            <select aria-label="Memory type" value={activeFilter}
              onChange={e => setActiveFilter(e.target.value as WallFilter)}>
              <option value="all">All types</option>
              <option value="photos">Photo strips</option>
              <option value="letters">Letters</option>
              <option value="moments">Notes &amp; moments</option>
            </select>
          </div>
        </div>
        <div className={styles.tools}>
          {viewMode === "board" && !filtering ? (
            <>
              <div className="relative" ref={magnetMenuRef}>
                <button type="button" onPointerDownCapture={showPress} ref={magnetButtonRef}
                  aria-expanded={isMagnetMenuOpen} onClick={() => setIsMagnetMenuOpen(open => !open)}>
                  <Magnet size={17} aria-hidden /> Magnets
                </button>
                {isMagnetMenuOpen && (
                  <div className={styles.tray} role="group" aria-label="Choose a magnet">
                    {MAGNET_CATALOG.map(m => (
                      <button type="button" key={m.kind} aria-label={m.label} title={m.label}
                        onPointerDownCapture={showPress} onClick={() => handleAddMagnet(m.kind)}>
                        <MagnetArtwork kind={m.kind} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button type="button" onClick={handleTidyWall} disabled={!items.length} onPointerDownCapture={showPress}>
                <LayoutGrid size={16} aria-hidden /> Tidy
              </button>
              <button type="button" onClick={handleScatterWall} disabled={!items.length} onPointerDownCapture={showPress}>
                <Shuffle size={16} aria-hidden /> Scatter
              </button>
              <button type="button" onClick={() => setSoundEnabled(value => !value)} onPointerDownCapture={showPress}
                aria-label={soundEnabled ? "Mute wall sounds" : "Enable wall sounds"}>
                {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
            </>
          ) : (
            <>
              <span role="status">{filteredItems.length} {filteredItems.length === 1 ? "memory" : "memories"}</span>
              {filtering && filteredItems.length > 0 && (
                <button type="button" onClick={clearFilters} onPointerDownCapture={showPress}>Clear filters</button>
              )}
            </>
          )}
          <RoomLink href="/photo-booth" aria-label="Photo Booth"><Camera size={18} /><span>Photo Booth</span></RoomLink>
        </div>

        {/* Main Content Area */}
        {wallError && (
          <div
            role="alert"
            className="rounded-xl border border-[#E8527D]/25 bg-[#FFFDFB] px-4 py-3 text-sm text-[#D13D68] flex items-center justify-between gap-3"
          >
            <span>Couldn’t refresh your Shared Wall.</span>
            <button
              type="button"
              className="font-semibold underline underline-offset-2 hover:text-[#E8527D] cursor-pointer shrink-0"
              onClick={() => void loadMemories()}
            >
              Try again
            </button>
          </div>
        )}
        {wallError && !items.length ? null : fetching ? (
          <div className="py-24 flex flex-col items-center gap-3">
            <Loader2 className="w-6 h-6 text-[#E8527D] animate-spin" />
            <p className="text-xs font-mono text-[#6B4E5D]">
              Pinning your Shared Wall…
            </p>
          </div>
        ) : viewMode === "board" ? (
          <section aria-label="Shared Wall pinboard" className={styles.board}>
            {filteredItems.length > 0 && (
              <p className={styles.hint}>
                {filtering ? "Clear filters to rearrange pins." : needsFit
                  ? "Fitted to this screen. Choose Tidy to save this layout for both of you."
                  : <><span>Drag a pin or use the arrow keys to move it.</span><span>Drag the grip above a pin to move it.</span></>}
              </p>
            )}
            <div ref={boardRef} style={{ minHeight: dynamicBoardHeight }} className="relative w-full"
              onPointerDownCapture={finishArrangement} onKeyDownCapture={finishArrangement}
              onTransitionEnd={e => { if (e.propertyName === "transform") finishArrangement(); }}>
              {!filteredItems.length && (filtering || !boardState.magnets.length) ? emptyWall : null}
              {filteredItems.map((item) => {
                const pos = displayPositions[item.id] ?? {
                  x: 24,
                  y: 64,
                  rotate: 0,
                };
                const noteStyle = defaultNoteStyle(item.id);
                const paperKey = pos.paper ?? noteStyle.paper;
                const charmKey = pos.charm ?? noteStyle.charm;
                const paper = PAPER_STOCKS[paperKey] ?? PAPER_STOCKS[noteStyle.paper];
                const charm = PIN_CHARMS[charmKey] ?? PIN_CHARMS[noteStyle.charm];

                return (
                  <WallPiece key={item.id} id={item.id} pos={pos} sound={soundEnabled}
                    onMove={filtering || needsFit ? undefined : (x, y) => {
                      persistBoardState(prev => ({
                        ...prev,
                        positions: {
                          ...prev.positions,
                          [item.id]: { ...(prev.positions[item.id] ?? pos), x, y },
                        },
                      }));
                    }}>
                    <OpenMemory item={item} inspect={setInspectingItem} />
                    {/* PHOTO STRIP PIN */}
                    {item.type === "photo" && (() => {
                      const imgs = [...(item.data.photo_strip_images || [])].sort(
                        (a, b) => a.position - b.position
                      );
                      const firstImg = imgs[0];
                      return (
                        <div
                          className="w-[208px] p-2.5 pb-4 rounded-sm border border-[#E7D3DC] shadow-[0_14px_26px_-10px_rgba(45,27,36,0.22)] space-y-2 relative cursor-pointer"
                          style={{
                            backgroundColor: item.data.frame_color || "#FFFFFF",
                          }}
                        >
                          {/* Translucent Washi Tape + Twin Magnets */}
                          <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 bg-[#F5CAD6]/85 rotate-[-2deg] rounded-[2px] shadow-2xs pointer-events-none" />
                          <div className="absolute -top-2 left-3 w-3.5 h-3.5 rounded-full bg-[#E8527D] border-2 border-white shadow-xs" />
                          <div className="absolute -top-2 right-3 w-3.5 h-3.5 rounded-full bg-[#38BDF8] border-2 border-white shadow-xs" />

                          {firstImg ? (
                            <div className="w-full aspect-[4/5] relative bg-black/5 overflow-hidden rounded-[2px]">
                              <EncryptedMemoryImage
                                src={firstImg.url}
                                pairId={item.data.pair_id}
                                stripId={item.data.id}
                                position={firstImg.position ?? 0}
                                alt={item.data.caption || "Photo strip"}
                                className="w-full h-full object-cover pointer-events-none"
                                containerClassName="w-full h-full relative"
                              />
                            </div>
                          ) : (
                            <div className="w-full aspect-[4/5] bg-[#FFF4F7] flex items-center justify-center text-[#B88B9D]">
                              <PikaIcon icon={CameraDuoStrokeIcon} size={26} />
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-1 px-0.5 pt-0.5">
                            <div className="min-w-0">
                              <p className="font-heading text-xs font-bold text-[#2D1B24] truncate">
                                {item.data.caption || "Us"}
                              </p>
                              <p className="text-[10px] font-mono text-[#6B4E5D]">
                                {formatWallDate(item.data.created_at)}
                              </p>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditItem(item);
                                }}
                                aria-label="Edit photo strip"
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 relative z-20 min-h-11 min-w-11 flex items-center justify-center rounded-lg text-[#6B4E5D] hover:text-[#8E2945] hover:bg-[#FFE8F0] transition-all cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingDelete(item);
                                }}
                                aria-label="Remove photo strip"
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 relative z-20 min-h-11 min-w-11 flex items-center justify-center rounded-lg text-[#6B4E5D] hover:text-[#E11D48] hover:bg-[#FFE8F0] transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* LOVE LETTER ENVELOPE PIN */}
                    {item.type === "letter" && (
                      <div
                        className="w-[216px] rounded-2xl bg-[#FFFDF8] border border-[#F5CAD6] p-4 shadow-[0_14px_26px_-10px_rgba(45,27,36,0.18)] space-y-2.5 relative cursor-pointer hover:border-[#E8527D]/60 transition-colors"
                      >
                        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#E8527D] border-2 border-white shadow-sm flex items-center justify-center text-white text-[9px]">
                          ♥
                        </div>
                        <div className="flex items-center gap-2.5 pt-1">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center shadow-xs shrink-0"
                            style={{
                              backgroundColor: item.data.wax_color || "#E8527D",
                            }}
                          >
                            <PikaIcon
                              icon={HeartDuoStrokeIcon}
                              size={14}
                              className="text-white"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-heading text-xs font-bold text-[#2D1B24] truncate">
                              Love Letter
                            </p>
                            <p className="text-[10px] font-mono text-[#6B4E5D]">
                              {formatWallDate(
                                item.data.sent_at || item.data.created_at
                              )}
                            </p>
                          </div>
                        </div>
                        {(() => {
                          const preview = getLetterPreview(item.data.content, 85);
                          return preview.isSealed ? (
                            <p className="text-xs font-sans italic text-[#7A5B6B] leading-relaxed line-clamp-2">
                              {preview.text}
                            </p>
                          ) : (
                            <p className="text-xs font-sans text-[#59474C] leading-relaxed line-clamp-3">
                              &ldquo;{preview.text}&rdquo;
                            </p>
                          );
                        })()}
                        <span className="inline-flex items-center gap-1 text-[10px] font-heading font-bold text-[#B8325B]">
                          Open envelope →
                        </span>
                      </div>
                    )}

                    {/* STICKY NOTE OR POLAROID MOMENT PIN */}
                    {item.type === "moment" && (
                      isValidPhotoUrl(item.data.photo_url) ? (
                        <div
                          className="w-[216px] bg-white border border-[#E7D3DC] p-2.5 pb-3.5 rounded-sm shadow-[0_14px_26px_-10px_rgba(45,27,36,0.2)] space-y-2 relative cursor-pointer"
                        >
                          <div
                            className={`absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full ${charm.bgClass} border-2 border-white shadow-sm flex items-center justify-center text-white text-[10px]`}
                          >
                            {charm.glyph}
                          </div>
                          <div className="w-full aspect-[4/3] relative rounded-[2px] overflow-hidden bg-[#FFF4F7]">
                            <EncryptedMemoryImage
                              src={item.data.photo_url}
                              pairId={item.data.pair_id}
                              stripId={item.data.id}
                              position={0}
                              alt={item.data.title || "Shared moment"}
                              className="w-full h-full object-cover pointer-events-none"
                              containerClassName="w-full h-full relative"
                            />
                          </div>
                          <div className="flex items-start justify-between gap-1 px-0.5">
                            <div className="min-w-0">
                              <p className="font-heading text-xs font-bold text-[#2D1B24] line-clamp-1">
                                {item.data.title}
                              </p>
                              {item.data.description && (
                                <p className="text-[11px] text-[#6B4E5D] line-clamp-2 mt-0.5">
                                  {item.data.description}
                                </p>
                              )}
                              <p className="text-[10px] font-mono text-[#6B4E5D] mt-1">
                                {formatWallDate(
                                  item.data.moment_date || item.data.created_at
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditItem(item);
                                }}
                                aria-label="Edit moment"
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 relative z-20 min-h-11 min-w-11 flex items-center justify-center rounded-lg text-[#6B4E5D] hover:text-[#8E2945] hover:bg-[#FFE8F0] transition-all cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingDelete(item);
                                }}
                                aria-label="Remove moment"
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 relative z-20 min-h-11 min-w-11 flex items-center justify-center rounded-lg text-[#6B4E5D] hover:text-[#E11D48] hover:bg-[#FFE8F0] transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`w-[214px] p-4 pt-5 rounded-sm border shadow-[0_12px_24px_-10px_rgba(45,27,36,0.2)] space-y-2 relative cursor-pointer ${paper.cardClass}`}
                        >
                          <div
                            className={`absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full ${charm.bgClass} border-2 border-white shadow-sm flex items-center justify-center text-white text-[10px]`}
                          >
                            {charm.glyph}
                          </div>
                          <div className="flex items-start justify-between gap-1 border-b border-black/10 pb-1.5">
                            <p className="font-heading min-w-0 text-[15px] font-bold leading-snug [overflow-wrap:anywhere] line-clamp-3">
                              {item.data.title}
                            </p>
                            <div className="flex items-center gap-0.5 -mt-1 -mr-1.5 shrink-0">
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditItem(item);
                                }}
                                aria-label="Edit note"
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 relative z-20 min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-black/10 transition-all cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingDelete(item);
                                }}
                                aria-label="Remove note"
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 relative z-20 min-h-11 min-w-11 flex items-center justify-center rounded-lg hover:bg-black/10 transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {item.data.description && (
                            <p className="font-sans text-sm leading-relaxed [overflow-wrap:anywhere] line-clamp-6">
                              {item.data.description}
                            </p>
                          )}
                          <p className="text-[10px] font-mono opacity-75 pt-0.5">
                            {formatWallDate(
                              item.data.moment_date || item.data.created_at
                            )}
                          </p>
                        </div>
                      )
                    )}
                  </WallPiece>
                );
              })}

              {!filtering && boardState.magnets.map(mag => (
                <WallPiece key={mag.id} id={mag.id} magnet sound={soundEnabled}
                  pos={{ ...mag, x: Math.min(mag.x, Math.max(12, boardWidth - 124)) }}
                  onMove={(x, y) => persistBoardState(prev => ({
                    ...prev,
                    magnets: prev.magnets.map(m => m.id === mag.id ? { ...m, x, y } : m),
                  }))}>
                  <div className="flex items-center gap-1">
                    <MagnetArtwork kind={mag.kind} />
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveMagnet(mag.id);
                      }}
                      aria-label="Remove magnet"
                      className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 w-11 h-11 rounded-full flex items-center justify-center text-[#6B4E5D] hover:text-[#E11D48] transition-all cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </WallPiece>
              ))}
            </div>
          </section>
        ) : (
          filteredItems.length === 0 ? emptyWall : (
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6">
              {filteredItems.map((item) => {
                if (item.type === "photo") {
                  const imgs = [...(item.data.photo_strip_images || [])].sort(
                    (a, b) => a.position - b.position
                  );
                  const firstImg = imgs[0];
                  return (
                    <article
                      key={item.id}
                      className="break-inside-avoid bg-white p-3 pb-5 rounded-2xl shadow-md border border-[#F5CAD6] flex flex-col gap-3 relative"
                      style={{
                        backgroundColor: item.data.frame_color || "#FFFFFF",
                      }}
                    >
                      <OpenMemory item={item} inspect={setInspectingItem} />
                      {firstImg ? (
                        <div
                          className="w-full aspect-[3/4] relative bg-black/5 overflow-hidden rounded-xl cursor-pointer"
                        >
                          <EncryptedMemoryImage
                            src={firstImg.url}
                            pairId={item.data.pair_id}
                            stripId={item.data.id}
                            position={firstImg.position ?? 0}
                            alt={item.data.caption || "Photo strip preview"}
                            className="w-full h-full object-cover"
                            containerClassName="w-full h-full relative"
                          />
                        </div>
                      ) : (
                        <div className="w-full aspect-[3/4] bg-[#FFF4F7] rounded-xl flex items-center justify-center text-[#B88B9D]">
                          <PikaIcon icon={CameraDuoStrokeIcon} size={28} />
                        </div>
                      )}
                      <div className="px-1 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-heading text-base font-bold text-[#2D1B24] truncate">
                            {item.data.caption || "Us"}
                          </p>
                          <p className="text-xs font-mono text-[#6B4E5D]">
                            {formatWallDate(item.data.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditItem(item)}
                            aria-label="Edit photo strip"
                            className="relative z-20 min-h-11 min-w-11 rounded-xl flex items-center justify-center text-[#6B4E5D] hover:text-[#8E2945] hover:bg-[#FFE8F0] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            aria-label="Delete photo strip"
                            className="relative z-20 min-h-11 min-w-11 rounded-xl flex items-center justify-center text-[#6B4E5D] hover:text-[#E11D48] hover:bg-[#FFE8F0] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                }

                if (item.type === "letter") {
                  return (
                    <Link
                      key={item.id}
                      href={`/love-letter?id=${encodeURIComponent(item.data.id)}`}
                      className="block break-inside-avoid outline-none group"
                    >
                      <article className="bg-[#FFFDF8] rounded-3xl border border-[#EAD4DC] p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all text-center space-y-3">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center shadow-sm mx-auto"
                          style={{
                            backgroundColor: item.data.wax_color || "#E8527D",
                          }}
                        >
                          <PikaIcon
                            icon={HeartDuoStrokeIcon}
                            size={16}
                            className="text-white"
                          />
                        </div>
                        <div>
                          <h3 className="font-heading font-bold text-lg text-[#2D1B24]">
                            Love Letter
                          </h3>
                          <p className="text-xs font-mono text-[#6B4E5D] mt-0.5">
                            {formatWallDate(
                              item.data.sent_at || item.data.created_at
                            )}
                          </p>
                        </div>
                        {(() => {
                          const preview = getLetterPreview(item.data.content);
                          return preview.isSealed ? (
                            <p className="text-sm font-sans italic text-[#7A5B6B] leading-relaxed">
                              {preview.text}
                            </p>
                          ) : (
                            <p className="text-sm font-sans text-[#59474C] leading-relaxed">
                              &ldquo;{preview.text}&rdquo;
                            </p>
                          );
                        })()}
                      </article>
                    </Link>
                  );
                }

                // Moment / Pinned Note card
                const style = defaultNoteStyle(item.id);
                const pos = boardState.positions[item.id];
                const paper = PAPER_STOCKS[pos?.paper ?? style.paper] ?? PAPER_STOCKS[style.paper];

                return (
                  <article
                    key={item.id}
                    className={`relative break-inside-avoid rounded-3xl border overflow-hidden shadow-sm ${
                      isValidPhotoUrl(item.data.photo_url)
                        ? "bg-[#FFFDFB] border-[#F5CAD6]"
                        : paper.cardClass
                    }`}
                  >
                    <OpenMemory item={item} inspect={setInspectingItem} />
                    {isValidPhotoUrl(item.data.photo_url) && (
                      <div
                        className="w-full aspect-[4/3] relative overflow-hidden cursor-pointer"
                      >
                        <EncryptedMemoryImage
                          src={item.data.photo_url}
                          pairId={item.data.pair_id}
                          stripId={item.data.id}
                          position={0}
                          alt={item.data.title || "Shared moment"}
                          className="w-full h-full object-cover"
                          containerClassName="w-full h-full relative"
                        />
                      </div>
                    )}
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono opacity-80 inline-flex items-center gap-1.5">
                          <PikaIcon
                            icon={HeartDuoStrokeIcon}
                            size={12}
                            className="text-[#E8527D]"
                          />
                          {formatWallDate(
                            item.data.moment_date || item.data.created_at
                          )}
                        </span>
                        <div className="flex items-center gap-0.5 -mr-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditItem(item)}
                            aria-label="Edit memory"
                            className="relative z-20 min-h-11 min-w-11 rounded-xl flex items-center justify-center opacity-80 hover:opacity-100 hover:bg-black/5 hover:text-[#8E2945] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            aria-label="Remove keepsake"
                            className="relative z-20 min-h-11 min-w-11 rounded-xl flex items-center justify-center opacity-80 hover:opacity-100 hover:bg-black/5 hover:text-[#E11D48] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <h3 className="font-heading font-bold text-lg leading-snug">
                        {item.data.title || "A special moment"}
                      </h3>
                      {item.data.description && (
                        <p className="text-sm font-sans leading-relaxed opacity-90">
                          {item.data.description}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )
        )}

      </main>

      {/* Add / Edit Memory Modal (Photos & Notes) */}
      <MemoryEditorModal
        open={memoryModalOpen}
        mode={editingMoment ? "edit" : "create"}
        initialMoment={editingMoment}
        initialPaper={editorPaper}
        initialCharm={editorCharm}
        partnerName={partnerName}
        saving={savingMemory}
        vaultMissingError={false}
        reducedMotion={prefersReducedMotion}
        onClose={() => {
          setMemoryModalOpen(false);
          setEditingMoment(null);
        }}
        onSave={handleSaveMemory}
      />

      {/* Edit Photo Strip Caption & Frame Modal */}
      <PhotoStripEditorModal
        strip={editingStrip}
        saving={savingStrip}
        reducedMotion={prefersReducedMotion}
        onClose={() => setEditingStrip(null)}
        onSave={handleSavePhotoStrip}
      />

      {/* Full-View Memory Lightbox */}
      <MemoryLightboxModal
        item={inspectingItem}
        reducedMotion={prefersReducedMotion}
        onClose={() => setInspectingItem(null)}
        onEdit={(item) => openEditItem(item)}
        onDelete={(item) => setPendingDelete(item)}
      />

      {/* Accessible Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.type === "photo"
            ? "Remove this photo strip?"
            : "Remove from Shared Wall?"
        }
        description={
          pendingDelete?.type === "photo"
            ? "This photo strip will be permanently removed from your Shared Wall for both of you."
            : "This pinned note or moment will be permanently deleted for both of you."
        }
        confirmLabel="Remove"
        destructive
        busy={deletingItem}
        onConfirm={executeDeleteItem}
        onCancel={() => {
          if (!deletingItem) setPendingDelete(null);
        }}
      />
    </div>
  );
}
