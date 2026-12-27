"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Camera,
  LayoutGrid,
  Loader2,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  CameraDuoStrokeIcon,
  EnvelopeDuoStrokeIcon,
  HeartDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { EncryptedMemoryImage } from "@/components/ui/encrypted-memory-image";
import { playWallSound } from "@/lib/shared-wall/sound";
import {
  decryptText,
  encryptPhotoBlob,
  fetchTransportPairKey,
  notifyVaultUnlocked,
  resolvePairKey,
  savePairKey,
  syncCodeTransportEnvelope,
  VAULT_UNLOCKED_EVENT,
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
    x: Math.max(18, Math.min(w - 84, Math.round(w / 2 - 32 + (Math.random() * 120 - 60)))),
    y: 78 + Math.round(Math.random() * 120),
    rotate: Number((Math.random() * 14 - 7).toFixed(1)),
  };
}
const VIEW_PREF_KEY = "pairfect_shared_wall_view";

const CARD_APPROX_HEIGHT: Record<UnifiedWallItem["type"], number> = {
  photo: 280,
  letter: 215,
  moment: 225,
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

function computeTidyPositions(
  items: UnifiedWallItem[],
  existing: Record<string, PinPosition>,
  boardW: number
): Record<string, PinPosition> {
  const safeW = Math.max(280, boardW);
  const cols = safeW >= 960 ? 4 : safeW >= 680 ? 3 : safeW >= 460 ? 2 : 1;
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
      y: 64 + row * 292,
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
  const paddingX = 18;
  const colW = Math.floor((safeW - paddingX * 2) / cols);
  const next: Record<string, PinPosition> = { ...existing };

  items.forEach((item, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const cardW = 216;
    const maxX = Math.max(12, safeW - cardW - 14);
    const jitterX = Math.round(((index * 37) % 34) - 17);
    const jitterY = Math.round(((index * 53) % 28) - 10);
    const tilt = Number((((index * 19) % 9) - 4).toFixed(1));
    const baseX = paddingX + col * colW + Math.max(0, Math.floor((colW - cardW) / 2));
    const prev = existing[item.id];
    next[item.id] = {
      x: Math.max(12, Math.min(maxX, baseX + jitterX)),
      y: Math.max(58, 66 + row * 288 + jitterY),
      rotate: tilt,
      paper: prev?.paper,
      charm: prev?.charm,
    };
  });
  return next;
}

/** Delicate warm string-light garland across the top of the Shared Wall. */
function FairyLightGarland({ reducedMotion }: { reducedMotion: boolean }) {
  const bulbs = [
    { x: 60, y: 24, color: "#FFD166" },
    { x: 165, y: 31, color: "#FF8FAB" },
    { x: 270, y: 21, color: "#FFE599" },
    { x: 380, y: 29, color: "#FBCFE8" },
    { x: 495, y: 22, color: "#FFD166" },
    { x: 610, y: 31, color: "#FF8FAB" },
    { x: 725, y: 22, color: "#FFE599" },
    { x: 840, y: 30, color: "#FBCFE8" },
    { x: 955, y: 22, color: "#FFD166" },
    { x: 1070, y: 30, color: "#FF8FAB" },
    { x: 1180, y: 23, color: "#FFE599" },
  ];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1240 44"
      preserveAspectRatio="none"
      className="w-full h-9 sm:h-11 pointer-events-none select-none overflow-visible"
    >
      <path
        d="M 0 10 Q 155 40 310 14 T 620 14 T 930 14 T 1240 12"
        fill="none"
        stroke="#D9B7C2"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {bulbs.map((b, idx) => (
        <g key={idx}>
          <circle
            cx={b.x}
            cy={b.y}
            r="9"
            fill={b.color}
            opacity={reducedMotion ? 0.2 : 0.25}
          />
          <circle
            cx={b.x}
            cy={b.y}
            r="3.8"
            fill={b.color}
            stroke="#FFFDF9"
            strokeWidth="1"
            className={reducedMotion ? "" : idx % 2 === 0 ? "animate-pulse" : ""}
          />
        </g>
      ))}
    </svg>
  );
}

function MagnetArtwork({ kind }: { kind: WallMagnetKind }) {
  if (kind === "mascot") {
    return (
      <div className="px-2 py-1.5 rounded-2xl bg-white border-2 border-[#F5CAD6] shadow-md">
        <CoupleBeansMascot className="w-12 h-9" interactive={false} />
      </div>
    );
  }
  if (kind === "strawberry") {
    return (
      <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#E11D48] to-[#FB7185] border-2 border-white shadow-md flex items-center justify-center text-xl">
        🍓
      </div>
    );
  }
  if (kind === "cassette") {
    return (
      <div className="w-16 h-10 rounded-lg bg-[#2D1B24] border-2 border-[#F5CAD6] shadow-md flex items-center justify-around px-1.5">
        <div className="w-3.5 h-3.5 rounded-full border border-white/80" />
        <span className="font-mono text-[7px] text-[#FFD166] font-bold tracking-wider">
          SIDE A
        </span>
        <div className="w-3.5 h-3.5 rounded-full border border-white/80" />
      </div>
    );
  }
  if (kind === "plane") {
    return (
      <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] border-2 border-white shadow-md flex items-center justify-center text-lg text-[#0369A1]">
        ✈
      </div>
    );
  }
  if (kind === "matcha") {
    return (
      <div className="w-12 h-12 rounded-full bg-[#DCFCE7] border-2 border-white shadow-md flex items-center justify-center text-xl">
        🍵
      </div>
    );
  }
  return (
    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#E8527D] to-[#9F1239] border-2 border-[#FFE8F0] shadow-md flex items-center justify-center text-white text-base">
      ✦
    </div>
  );
}

export function SharedWallView({
  initialView,
}: {
  initialView?: WallViewMode;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { user, pair, partner, profile, loading } = useAuth();
  const pairId = pair?.id ?? null;
  const userId = user?.id ?? null;
  const supabase = useMemo(() => createClient(), []);

  const [items, setItems] = useState<UnifiedWallItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const qpView = searchParams.get("view");
  const [viewOverride, setViewOverride] = useState<WallViewMode | null>(() => {
    if (initialView) return initialView;
    if (qpView === "archive" || qpView === "board") return qpView;
    if (typeof window !== "undefined") {
      try {
        const saved = window.localStorage.getItem(VIEW_PREF_KEY);
        if (saved === "archive" || saved === "board") return saved;
      } catch {}
    }
    return null;
  });
  const viewMode: WallViewMode =
    viewOverride ??
    (qpView === "archive" || qpView === "board" ? qpView : initialView ?? "board");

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
  const [vaultMissingError, setVaultMissingError] = useState(false);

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

  // Track drag distance so dragging a letter card doesn't trigger link navigation
  const draggedItemIdRef = useRef<string | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const remoteLayoutSupportedRef = useRef<boolean | null>(null);
  const remoteSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressVaultReloadRef = useRef(false);

  // Measure pinboard width responsively
  useEffect(() => {
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => setBoardWidth(Math.max(280, el.clientWidth));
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
      if (e.key === "Escape") setIsMagnetMenuOpen(false);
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
      const [momentsRes, stripsRes, lettersRes, remoteLayout] = await Promise.all([
        load("shared_moments", "*"), load("photo_strips", "*, photo_strip_images(*)"),
        load("love_letters", "*", "sent_at"),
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
        suppressVaultReloadRef.current = true;
        const vaultKey = await resolvePairKey(pairId, pair?.invite_code).catch(() => null);
        suppressVaultReloadRef.current = false;
        const nowMs = Date.now();
        let healedTransportKey: CryptoKey | null = null;
        let transportChecked = false;
        let healedAny = false;
        const resolvedLetters = await Promise.all(
          (lettersRes as SharedWallLetter[]).map(async (l) => {
            const unsealAt = l.unseal_at;
            const isFutureLocked = Boolean(
              unsealAt && Date.parse(unsealAt) > nowMs && l.sender_id !== userId
            );
            if (isFutureLocked) {
              return { ...l, content: null };
            }
            if (
              vaultKey &&
              typeof l.content === "string" &&
              l.content.startsWith("enc:v1:")
            ) {
              try {
                const decrypted = await decryptText(l.content.slice(7), vaultKey);
                return { ...l, content: decrypted };
              } catch {
                if (!transportChecked) {
                  transportChecked = true;
                  healedTransportKey = await fetchTransportPairKey(pairId, pair?.invite_code);
                }
                if (healedTransportKey) {
                  try {
                    const decrypted = await decryptText(l.content.slice(7), healedTransportKey);
                    healedAny = true;
                    return { ...l, content: decrypted };
                  } catch {
                    // Keep sealed fallback if transport key also doesn't match
                  }
                }
              }
            }
            return l;
          })
        );
        if (healedAny && healedTransportKey) {
          await savePairKey(pairId, healedTransportKey);
          suppressVaultReloadRef.current = true;
          notifyVaultUnlocked(pairId);
          suppressVaultReloadRef.current = false;
        }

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
        const w = boardRef.current?.clientWidth || 860;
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
  }, [pairId, pair?.invite_code, supabase, userId, fetchRemoteWallLayout, scheduleRemoteLayoutSave]);

  useEffect(() => {
    if (!pairId || loading) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadMemories();
    });
    const onVaultUnlocked = (e: Event) => {
      if (suppressVaultReloadRef.current) return;
      const detail = (e as CustomEvent<{ pairId?: string }>).detail;
      if (detail?.pairId && detail.pairId !== pairId) return;
      if (!cancelled) void loadMemories();
    };
    window.addEventListener(VAULT_UNLOCKED_EVENT, onVaultUnlocked);
    return () => {
      cancelled = true;
      window.removeEventListener(VAULT_UNLOCKED_EVENT, onVaultUnlocked);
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

  // Dynamic pinboard canvas height so zero items EVER clip or disappear below the fold
  const dynamicBoardHeight = useMemo(() => {
    let maxBottom = 620;
    filteredItems.forEach((item) => {
      const pos = boardState.positions[item.id];
      if (pos) {
        const approxH = CARD_APPROX_HEIGHT[item.type];
        maxBottom = Math.max(maxBottom, pos.y + approxH + 90);
      }
    });
    boardState.magnets.forEach((m) => {
      maxBottom = Math.max(maxBottom, m.y + 110);
    });
    return Math.min(3600, maxBottom);
  }, [filteredItems, boardState]);

  const handleSwitchView = (next: WallViewMode) => {
    setViewOverride(next);
    try {
      window.localStorage.setItem(VIEW_PREF_KEY, next);
    } catch {}
  };

  const handleTidyWall = () => {
    playWallSound("chime", soundEnabled);
    const w = boardRef.current?.clientWidth || boardWidth;
    persistBoardState((prev) => ({
      ...prev,
      positions: computeTidyPositions(filteredItems, prev.positions, w),
    }));
    toast.info("Shared Wall tidied up!");
  };

  const handleScatterWall = () => {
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
    toast.success("Magnet stuck to your Shared Wall!");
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
    setVaultMissingError(false);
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
      setVaultMissingError(false);
      setMemoryModalOpen(true);
    }
  };

  const handleSaveMemory = async (payload: MemorySavePayload) => {
    if (!pair?.id || !user?.id || savingMemory) return;
    setSavingMemory(true);
    setVaultMissingError(false);

    const isEdit = Boolean(payload.existingMoment);
    const momentId = payload.existingMoment?.id || crypto.randomUUID();
    const oldPhotoUrl = payload.existingMoment?.photo_url || null;
    let nextPhotoUrl: string | null = payload.removeExistingPhoto ? null : oldPhotoUrl;
    let newlyUploadedPath: string | null = null;

    try {
      // Encrypt and upload new photo if attached
      if (payload.photoFile) {
        const vaultKey = await resolvePairKey(pair.id, pair.invite_code);
        if (!vaultKey) {
          setVaultMissingError(true);
          toast.error("Unlock your private vault in Settings to add encrypted photos.");
          return;
        }
        const compressed = await compressImageForWall(payload.photoFile);
        const encryptedBlob = await encryptPhotoBlob(compressed, vaultKey, {
          pairId: pair.id,
          stripId: momentId,
          position: 0,
        });
        void syncCodeTransportEnvelope(pair.id, pair.invite_code, vaultKey);
        const storagePath = `${pair.id}/moment_${momentId}_${Date.now()}.enc`;
        const { error: uploadErr } = await supabase.storage
          .from("memories")
          .upload(storagePath, encryptedBlob, {
            contentType: "application/octet-stream",
            upsert: false,
          });
        if (uploadErr) throw uploadErr;
        newlyUploadedPath = storagePath;
        nextPhotoUrl = storagePath;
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
        const w = boardRef.current?.clientWidth || boardWidth;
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

  const partnerName = partner?.display_name || "your partner";

  return (
    <div className="min-h-dvh bg-[var(--bg)] flex flex-col items-center sanctuary-page-pane">
      <Navigation />

      <main
        id="main-content"
        tabIndex={-1}
        className="w-full max-w-7xl mx-auto px-4 sm:px-8 pt-20 pb-28 lg:pb-16 space-y-7"
      >
        {/* Whimsical Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-4 border-b border-[#F5CAD6]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <CoupleBeansMascot
              className="w-20 h-14 shrink-0"
              interactive={false}
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFE8F0] border border-[#F5CAD6] text-[11px] font-mono font-bold uppercase tracking-wider text-[#8E2945]">
                  <Pin className="w-3 h-3" />
                  Shared Wall
                </span>
                {partnerOnWall && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E2F7EC] border border-[#A7E3C3] text-[11px] font-sans font-semibold text-[#17593B]">
                    <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                    {partnerName} is peeking at the wall
                  </span>
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl font-heading font-bold tracking-tight text-[#2D1B24]">
                Your little wall of{" "}
                <span className="text-[#E8527D]">everything</span>.
              </h1>
              <p className="text-xs sm:text-sm text-[#6B4E5D] max-w-xl font-sans leading-relaxed">
                Pin notes, drag photostrips &amp; love letters, stick magnets, and arrange your living keepsakes together.
              </p>
            </div>
          </div>

          {/* Segmented Pinboard / Archive Toggle + Primary Pin Action */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="Shared Wall view mode"
              className="inline-flex p-1 rounded-full bg-[#FFFDFB] border border-[#F5CAD6] shadow-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "board"}
                onClick={() => handleSwitchView("board")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-heading font-bold transition-colors cursor-pointer ${
                  viewMode === "board"
                    ? "bg-[#E8527D] text-white shadow-xs"
                    : "text-[#6B4E5D] hover:text-[#2D1B24]"
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>Pinboard</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "archive"}
                onClick={() => handleSwitchView("archive")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-heading font-bold transition-colors cursor-pointer ${
                  viewMode === "archive"
                    ? "bg-[#E8527D] text-white shadow-xs"
                    : "text-[#6B4E5D] hover:text-[#2D1B24]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Archive</span>
              </button>
            </div>

            <button
              type="button"
              onClick={openCreateMemoryModal}
              className="inline-flex items-center gap-1.5 min-h-10 px-4 py-2 rounded-full bg-[#E8527D] hover:bg-[#D13D68] text-white font-heading text-xs font-bold shadow-sm active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Memory</span>
            </button>
          </div>
        </div>

        {/* Filters, Search & Pinboard Tools */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex items-center gap-1.5 p-1 bg-[#FFFDFB] border border-[#F5CAD6] rounded-full shadow-2xs overflow-x-auto scrollbar-hide">
            {(
              [
                { id: "all", label: "All" },
                { id: "photos", label: "Photos" },
                { id: "letters", label: "Letters" },
                { id: "moments", label: "Notes & Moments" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-sans whitespace-nowrap transition-colors cursor-pointer ${
                  activeFilter === f.id
                    ? "bg-[#FFE8F0] text-[#8E2945] font-bold"
                    : "text-[#6B4E5D] font-medium hover:bg-[#FFF5F8]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === "board" && (
              <>
                {/* Collectible Magnet Picker */}
                <div className="relative" ref={magnetMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsMagnetMenuOpen((v) => !v)}
                    aria-expanded={isMagnetMenuOpen}
                    className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-2 rounded-full bg-[#FFFDFB] hover:bg-[#FFF4F7] border border-[#F5CAD6] text-xs font-heading font-bold text-[#59474C] shadow-2xs transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#E8527D]" />
                    <span>Magnet</span>
                  </button>
                  {isMagnetMenuOpen && (
                    <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-56 rounded-2xl bg-[#FFFDFB] border border-[#F5CAD6] shadow-xl p-2 grid grid-cols-2 gap-1.5 z-40">
                      {MAGNET_CATALOG.map((m) => (
                        <button
                          key={m.kind}
                          type="button"
                          onClick={() => handleAddMagnet(m.kind)}
                          className="flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-[#FFE8F0] text-left text-xs font-heading font-semibold text-[#2D1B24] transition-colors cursor-pointer"
                        >
                          <span className="text-base leading-none">{m.preview}</span>
                          <span className="truncate">{m.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleTidyWall}
                  title="Snap keepsakes into a neat grid"
                  className="inline-flex items-center gap-1.5 min-h-10 px-3 py-2 rounded-full bg-[#FFFDFB] hover:bg-[#FFF4F7] border border-[#F5CAD6] text-xs font-heading font-bold text-[#59474C] shadow-2xs transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#8E2945]" />
                  <span>Tidy</span>
                </button>

                <button
                  type="button"
                  onClick={handleScatterWall}
                  title="Scatter keepsakes whimsically"
                  className="inline-flex items-center gap-1.5 min-h-10 px-3 py-2 rounded-full bg-[#FFFDFB] hover:bg-[#FFF4F7] border border-[#F5CAD6] text-xs font-heading font-bold text-[#59474C] shadow-2xs transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#8E2945]" />
                  <span className="hidden sm:inline">Scatter</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  aria-label={soundEnabled ? "Mute wall clacks" : "Unmute wall clacks"}
                  title={soundEnabled ? "Mute wall clacks" : "Enable wall clacks"}
                  className="min-h-10 min-w-10 rounded-full bg-[#FFFDFB] hover:bg-[#FFF4F7] border border-[#F5CAD6] text-[#59474C] flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
              </>
            )}

            <Link
              href="/photo-booth"
              className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-2 rounded-full bg-[#FFFDFB] hover:bg-[#FFF4F7] border border-[#F5CAD6] text-xs font-heading font-bold text-[#59474C] shadow-2xs transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-[#E8527D]" />
              <span>Booth</span>
            </Link>

            <div className="relative flex-1 sm:flex-initial sm:w-52">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B4E5D]" />
              <input
                type="text"
                placeholder="Search wall…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[#FFFDFB] border border-[#F5CAD6] rounded-full text-sm font-sans focus:outline-none focus:ring-2 focus:ring-[#E8527D]/40 placeholder:text-[#6B4E5D] text-[#2D1B24]"
              />
            </div>
          </div>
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
        {fetching ? (
          <div className="py-24 flex flex-col items-center gap-3">
            <Loader2 className="w-6 h-6 text-[#E8527D] animate-spin" />
            <p className="text-xs font-mono text-[#6B4E5D]">
              Pinning your Shared Wall…
            </p>
          </div>
        ) : viewMode === "board" ? (
          /* ═══════════════════════════════════════════════════
             PINBOARD VIEW — THE WHIMSICAL LIVING COUPLE WALL
             ═══════════════════════════════════════════════════ */
          <section
            aria-label="Interactive Shared Wall Pinboard"
            className="relative w-full rounded-[32px] bg-gradient-to-b from-[#FFFDF9] via-[#FFF7F1] to-[#FFE8F0] border-2 border-[#F5CAD6] shadow-[0_24px_60px_-24px_rgba(142,41,69,0.22)] overflow-hidden"
          >
            {/* Delicate Fairy Lights String Garland */}
            <div className="relative z-10 px-2 pt-1">
              <FairyLightGarland reducedMotion={prefersReducedMotion} />
            </div>

            {/* Subtle Studio Wall Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-3 border-b border-[#F5CAD6]/70 text-[11px] font-mono text-[#6B4E5D]">
              <span>
                Drag notes, photos &amp; magnets anywhere · synced with {partnerName}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/85 border border-[#F5CAD6] text-[#8E2945] font-bold tabular-nums">
                {filteredItems.length} pinned{" "}
                {filteredItems.length === 1 ? "keepsake" : "keepsakes"}
              </span>
            </div>

            {/* Interactive Dot-Grid Canvas */}
            <div
              ref={boardRef}
              style={{ minHeight: `${dynamicBoardHeight}px` }}
              className="relative w-full bg-[radial-gradient(#DFB7C0_1.15px,transparent_1.15px)] [background-size:24px_24px] p-4 transition-[min-height] duration-300"
            >
              {filteredItems.length === 0 && boardState.magnets.length === 0 && (
                <div className="max-w-md mx-auto my-14 p-7 rounded-3xl bg-[#FFFDFB]/95 border border-[#F5CAD6] shadow-md text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#FFE8F0] text-[#E8527D] flex items-center justify-center mx-auto">
                    <Pin className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl font-heading font-bold text-[#2D1B24]">
                    {activeFilter !== "all" || searchQuery.trim()
                      ? "Nothing matches that filter"
                      : "Your Shared Wall is waiting for its first pin"}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6B4E5D] leading-relaxed">
                    {activeFilter !== "all" || searchQuery.trim()
                      ? "Clear your filter or search to see all your pinned keepsakes."
                      : "Stick a handwritten note, snap a photo strip in the Photobooth, or drop a cute magnet to make this wall yours."}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                    {activeFilter !== "all" || searchQuery.trim() ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveFilter("all");
                          setSearchQuery("");
                        }}
                        className="btn-journal py-2 px-5 text-xs cursor-pointer"
                      >
                        Clear filters
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={openCreateMemoryModal}
                          className="btn-journal py-2 px-5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add your first memory
                        </button>
                        <Link
                          href="/photo-booth"
                          className="btn-journal-ghost py-2 px-4 text-xs inline-flex items-center gap-1.5"
                        >
                          <PikaIcon icon={CameraDuoStrokeIcon} size={14} /> Snap a strip
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Pinned Keepsakes */}
              {filteredItems.map((item) => {
                const pos = boardState.positions[item.id] ?? {
                  x: 24,
                  y: 64,
                  rotate: 0,
                };
                const noteStyle = defaultNoteStyle(item.id);
                const paperKey = pos.paper ?? noteStyle.paper;
                const charmKey = pos.charm ?? noteStyle.charm;
                const paper = PAPER_STOCKS[paperKey];
                const charm = PIN_CHARMS[charmKey];

                return (
                  <motion.div
                    key={item.id}
                    drag
                    dragConstraints={boardRef}
                    dragElastic={0.08}
                    dragMomentum={false}
                    onDragStart={() => {
                      draggedItemIdRef.current = item.id;
                      playWallSound("peel", soundEnabled);
                    }}
                    onDragEnd={(event) => {
                      playWallSound("snap", soundEnabled);
                      const boardRect = boardRef.current?.getBoundingClientRect();
                      const targetEl = (event.target as HTMLElement | null)?.closest<HTMLElement>(
                        "[data-wall-card]"
                      );
                      if (boardRect && targetEl) {
                        const cardRect = targetEl.getBoundingClientRect();
                        const rawX = Math.round(cardRect.left - boardRect.left);
                        const rawY = Math.round(cardRect.top - boardRect.top);
                        const maxX = Math.max(12, Math.round(boardRect.width - cardRect.width - 12));
                        const maxY = Math.max(52, Math.round(boardRect.height - cardRect.height - 16));
                        const clampedX = Math.max(12, Math.min(maxX, rawX));
                        const clampedY = Math.max(48, Math.min(maxY, rawY));
                        persistBoardState((prev) => ({
                          ...prev,
                          positions: {
                            ...prev.positions,
                            [item.id]: {
                              ...pos,
                              x: clampedX,
                              y: clampedY,
                            },
                          },
                        }));
                      }
                      setTimeout(() => {
                        if (draggedItemIdRef.current === item.id) {
                          draggedItemIdRef.current = null;
                        }
                      }, 120);
                    }}
                    whileDrag={
                      prefersReducedMotion
                        ? { zIndex: 60 }
                        : { scale: 1.05, zIndex: 60, cursor: "grabbing" }
                    }
                    initial={false}
                    animate={{ x: pos.x, y: pos.y, rotate: pos.rotate }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: "spring", stiffness: 320, damping: 28 }
                    }
                    data-wall-card={item.id}
                    className="absolute top-0 left-0 cursor-grab select-none z-20 group"
                  >
                    {/* PHOTO STRIP PIN */}
                    {item.type === "photo" && (() => {
                      const imgs = [...(item.data.photo_strip_images || [])].sort(
                        (a, b) => a.position - b.position
                      );
                      const firstImg = imgs[0];
                      return (
                        <div
                          onClick={() => {
                            if (draggedItemIdRef.current === item.id) return;
                            setInspectingItem(item);
                          }}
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
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 min-h-8 min-w-8 flex items-center justify-center rounded-lg text-[#6B4E5D] hover:text-[#8E2945] hover:bg-[#FFE8F0] transition-all cursor-pointer"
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
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 min-h-8 min-w-8 flex items-center justify-center rounded-lg text-[#6B4E5D] hover:text-[#E11D48] hover:bg-[#FFE8F0] transition-all cursor-pointer"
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
                        onClick={() => {
                          if (draggedItemIdRef.current === item.id) return;
                          router.push(
                            `/love-letter?id=${encodeURIComponent(item.data.id)}`
                          );
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(
                              `/love-letter?id=${encodeURIComponent(item.data.id)}`
                            );
                          }
                        }}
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
                          onClick={() => {
                            if (draggedItemIdRef.current === item.id) return;
                            setInspectingItem(item);
                          }}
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
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 min-h-8 min-w-8 flex items-center justify-center rounded-lg text-[#6B4E5D] hover:text-[#8E2945] hover:bg-[#FFE8F0] transition-all cursor-pointer"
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
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 min-h-8 min-w-8 flex items-center justify-center rounded-lg text-[#6B4E5D] hover:text-[#E11D48] hover:bg-[#FFE8F0] transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div
                          onClick={() => {
                            if (draggedItemIdRef.current === item.id) return;
                            setInspectingItem(item);
                          }}
                          className={`w-[214px] p-4 pt-5 rounded-sm border shadow-[0_12px_24px_-10px_rgba(45,27,36,0.2)] space-y-2 relative cursor-pointer ${paper.cardClass}`}
                        >
                          <div
                            className={`absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full ${charm.bgClass} border-2 border-white shadow-sm flex items-center justify-center text-white text-[10px]`}
                          >
                            {charm.glyph}
                          </div>
                          <div className="flex items-start justify-between gap-1 border-b border-black/10 pb-1.5">
                            <p className="font-heading text-xs font-bold leading-snug break-words">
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
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 min-h-7 min-w-7 flex items-center justify-center rounded-lg hover:bg-black/10 transition-all cursor-pointer"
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
                                className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 min-h-7 min-w-7 flex items-center justify-center rounded-lg hover:bg-black/10 transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {item.data.description && (
                            <p className="font-sans text-xs leading-relaxed break-words">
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
                  </motion.div>
                );
              })}

              {/* Collectible Whimsical Magnets */}
              {boardState.magnets.map((mag) => (
                <motion.div
                  key={mag.id}
                  drag
                  dragConstraints={boardRef}
                  dragElastic={0.1}
                  dragMomentum={false}
                  onDragStart={() => playWallSound("peel", soundEnabled)}
                  onDragEnd={(event) => {
                    playWallSound("snap", soundEnabled);
                    const boardRect = boardRef.current?.getBoundingClientRect();
                    const el = (event.target as HTMLElement | null)?.closest<HTMLElement>(
                      "[data-wall-magnet]"
                    );
                    if (boardRect && el) {
                      const r = el.getBoundingClientRect();
                      const clampedX = Math.max(
                        12,
                        Math.min(
                          Math.max(12, Math.round(boardRect.width - r.width - 12)),
                          Math.round(r.left - boardRect.left)
                        )
                      );
                      const clampedY = Math.max(
                        44,
                        Math.min(
                          Math.max(44, Math.round(boardRect.height - r.height - 12)),
                          Math.round(r.top - boardRect.top)
                        )
                      );
                      persistBoardState((prev) => ({
                        ...prev,
                        magnets: prev.magnets.map((m) =>
                          m.id === mag.id ? { ...m, x: clampedX, y: clampedY } : m
                        ),
                      }));
                    }
                  }}
                  whileDrag={prefersReducedMotion ? { zIndex: 70 } : { scale: 1.12, zIndex: 70 }}
                  initial={false}
                  animate={{ x: mag.x, y: mag.y, rotate: mag.rotate }}
                  data-wall-magnet={mag.id}
                  className="absolute top-0 left-0 cursor-grab select-none z-30 group"
                >
                  <div className="relative">
                    <MagnetArtwork kind={mag.kind} />
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveMagnet(mag.id);
                      }}
                      aria-label="Remove magnet"
                      className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white border border-[#F5CAD6] shadow-xs flex items-center justify-center text-[#6B4E5D] hover:text-[#E11D48] transition-all cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        ) : (
          /* ═══════════════════════════════════════════════════
             ARCHIVE GRID VIEW — CLEAN SEARCHABLE MASONRY
             ═══════════════════════════════════════════════════ */
          filteredItems.length === 0 ? (
            <div className="text-center py-20 px-4 bg-[#FFFDFB] border border-[#F5CAD6] rounded-3xl shadow-xs max-w-2xl mx-auto space-y-5">
              <div className="w-16 h-16 rounded-full bg-[#FFE8F0] flex items-center justify-center mx-auto text-[#E8527D]">
                <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={28} />
              </div>
              <h2 className="text-2xl font-heading font-bold tracking-tight text-[#2D1B24]">
                {activeFilter !== "all" || searchQuery.trim()
                  ? "No matching keepsakes"
                  : "Your Shared Wall archive is empty."}
              </h2>
              <p className="text-sm text-[#6B4E5D] font-sans max-w-md mx-auto">
                {activeFilter !== "all" || searchQuery.trim()
                  ? "Try another keyword or clear your filters to browse everything."
                  : "Pin a note, write a love letter, or snap a photo strip to begin your shared keepsake archive."}
              </p>
              <div className="flex flex-wrap gap-3 justify-center pt-2">
                {activeFilter !== "all" || searchQuery.trim() ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter("all");
                      setSearchQuery("");
                    }}
                    className="btn-journal py-2 px-6 shadow-sm cursor-pointer"
                  >
                    Clear filters
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={openCreateMemoryModal}
                      className="btn-journal py-2 px-5 shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Add Memory
                    </button>
                    <Link
                      href="/love-letter"
                      className="btn-journal-ghost py-2 px-5 inline-flex items-center gap-2"
                    >
                      <PikaIcon icon={EnvelopeDuoStrokeIcon} size={16} /> Write a Letter
                    </Link>
                  </>
                )}
              </div>
            </div>
          ) : (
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
                      {firstImg ? (
                        <div
                          onClick={() => setInspectingItem(item)}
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
                            className="min-h-10 min-w-10 rounded-xl flex items-center justify-center text-[#6B4E5D] hover:text-[#8E2945] hover:bg-[#FFE8F0] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            aria-label="Delete photo strip"
                            className="min-h-10 min-w-10 rounded-xl flex items-center justify-center text-[#6B4E5D] hover:text-[#E11D48] hover:bg-[#FFE8F0] transition-colors cursor-pointer"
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
                const paper = PAPER_STOCKS[pos?.paper ?? style.paper];

                return (
                  <article
                    key={item.id}
                    className={`break-inside-avoid rounded-3xl border overflow-hidden shadow-sm ${
                      isValidPhotoUrl(item.data.photo_url)
                        ? "bg-[#FFFDFB] border-[#F5CAD6]"
                        : paper.cardClass
                    }`}
                  >
                    {isValidPhotoUrl(item.data.photo_url) && (
                      <div
                        onClick={() => setInspectingItem(item)}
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
                            className="min-h-9 min-w-9 rounded-xl flex items-center justify-center opacity-80 hover:opacity-100 hover:bg-black/5 hover:text-[#8E2945] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            aria-label="Remove keepsake"
                            className="min-h-9 min-w-9 rounded-xl flex items-center justify-center opacity-80 hover:opacity-100 hover:bg-black/5 hover:text-[#E11D48] transition-colors cursor-pointer"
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
        vaultMissingError={vaultMissingError}
        reducedMotion={prefersReducedMotion}
        onClose={() => {
          setMemoryModalOpen(false);
          setEditingMoment(null);
          setVaultMissingError(false);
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
