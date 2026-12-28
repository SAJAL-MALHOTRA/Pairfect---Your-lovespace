"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { PairfectMark } from "@/components/ui/pairfect-logo";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import {
  STRIP_STYLE_OPTIONS,
  renderPairfectStripCanvas,
  type StripStyleKey,
} from "@/lib/booth/strip-canvas-renderer";
import { BoothStripPreview, StripThemeMiniThumb } from "./booth-strip-preview";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  CameraDuoStrokeIcon,
  HeartDuoStrokeIcon,
  KeyLeftDuoStrokeIcon,
  LayerTwoDuoStrokeIcon,
  UserDuoStrokeIcon,
  UserLoveHeartDuoStrokeIcon,
} from "@pikaicons/core-free";
import {
  Camera,
  Mic,
  MicOff,
  Zap,
  ZapOff,
  Maximize2,
  Minimize2,
  Download,
  Heart,
  Printer,
  Check,
  Share2,
  Copy,
  ArrowLeft,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Users,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLensBoothMedia } from "@/hooks/use-lens-booth-media";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { BoothPrintTheater } from "./booth-print-theater";
import { trackActivationEvent, trackPhotoboothDownload, trackRitualCompleted } from "@/lib/analytics";
import { toast } from "@/components/ui/toast";
import curtainStyles from "./booth-curtain.module.css";
import { BOOTH_CODE_LENGTH, generateBoothCode, normalizeBoothCode } from "@/lib/booth/invite-code";

// Filter definitions matching LensBooth looks
export type BoothFilterKey =
  | "none"
  | "soft_warm"
  | "mono_noir"
  | "golden_hour"
  | "vintage_rose"
  | "film_35mm";

interface FilterOption {
  key: BoothFilterKey;
  label: string;
  css: string;
}

const BOOTH_FILTERS: FilterOption[] = [
  { key: "none", label: "Natural", css: "none" },
  {
    key: "soft_warm",
    label: "Soft Warm",
    css: "brightness(1.06) saturate(1.18) sepia(0.16) contrast(1.03)",
  },
  {
    key: "mono_noir",
    label: "Mono Noir",
    css: "grayscale(1) contrast(1.28) brightness(1.02)",
  },
  {
    key: "golden_hour",
    label: "Golden Hour",
    css: "sepia(0.35) saturate(1.35) contrast(1.08) hue-rotate(6deg)",
  },
  {
    key: "vintage_rose",
    label: "Vintage Rose",
    css: "sepia(0.22) saturate(1.12) contrast(1.05) hue-rotate(-12deg)",
  },
  {
    key: "film_35mm",
    label: "Film 35mm",
    css: "contrast(1.18) saturate(0.9) sepia(0.12) brightness(0.98)",
  },
];

export type { StripStyleKey };

// Background textures
export type BackgroundTheme = "grid" | "parchment" | "blush" | "pastel";

interface BackgroundOption {
  key: BackgroundTheme;
  label: string;
  className: string;
}

const BACKGROUND_OPTIONS: BackgroundOption[] = [
  { key: "grid", label: "Pairfect Grid", className: "booth-grid-canvas paper-grain" },
  { key: "parchment", label: "Cozy Paper", className: "bg-[#FFF5F8] paper-grain" },
  { key: "blush", label: "Rose Sanctuary", className: "bg-[#FFE8F0] paper-grain" },
  { key: "pastel", label: "Candy Pink", className: "bg-[#FFF0F4] paper-grain" },
];

function formatBoothDate(date: Date = new Date()): string {
  const month = date.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
  const day = String(date.getDate()).padStart(2, "0");
  const year = date.getFullYear();
  const time = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${month} ${day}, ${year} • ${time}`;
}

// Center-crop drawing helper for canvas
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  x: number,
  y: number,
  w: number,
  h: number,
  zoomScale = 1
) {
  const imgW =
    (img as HTMLVideoElement).videoWidth ||
    (img as HTMLImageElement).naturalWidth ||
    (img as HTMLCanvasElement).width ||
    640;
  const imgH =
    (img as HTMLVideoElement).videoHeight ||
    (img as HTMLImageElement).naturalHeight ||
    (img as HTMLCanvasElement).height ||
    480;
  const imgRatio = imgW / imgH;
  const targetRatio = w / h;
  let sx = 0,
    sy = 0,
    sWidth = imgW,
    sHeight = imgH;

  if (imgRatio > targetRatio) {
    sWidth = imgH * targetRatio;
    sx = (imgW - sWidth) / 2;
  } else {
    sHeight = imgW / targetRatio;
    sy = (imgH - sHeight) / 2;
  }

  if (zoomScale > 1) {
    sx += (sWidth - sWidth / zoomScale) / 2;
    sy += (sHeight - sHeight / zoomScale) / 2;
    sWidth /= zoomScale;
    sHeight /= zoomScale;
  } else if (zoomScale < 1) {
    ctx.fillStyle = "#18141a";
    ctx.fillRect(x, y, w, h);
    x += w * (1 - zoomScale) / 2;
    y += h * (1 - zoomScale) / 2;
    w *= zoomScale;
    h *= zoomScale;
  }
  ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
}

interface LensBoothViewProps {
  initialSessionId?: string | null;
  initialMode?: "solo" | "duo" | null;
  onExit?: () => void;
}

const BACKGROUND_SWATCHES: Record<BackgroundTheme, string> = {
  grid: "bg-[#FFF5F8] border-[#DFD3C3]",
  parchment: "bg-[#FFF5F8] border-[#E4D8CA]",
  blush: "bg-[#FFE8F0] border-[#DDD0C0]",
  pastel: "bg-[#FFF0F4] border-[#F5CAD6]",
};

const PEEK_STRIP_PHOTOS_ALT = [
  { src: "/booth/couple-reunion.jpg", alt: "", frame: "01" },
  { src: "/booth/couple-heart.jpg", alt: "", frame: "02" },
  { src: "/booth/couple-cozy.jpg", alt: "", frame: "03" },
];

export default function LensBoothView({
  initialSessionId,
  initialMode,
  onExit,
}: LensBoothViewProps) {
  const { user, partner, profile, pair, loading: authLoading } = useAuth();
  const [supabase] = useState(createClient);
  const [partnerLiveBooth, setPartnerLiveBooth] = useState<{ code: string; hostName: string } | null>(null);
  const [isCodeCopied, setIsCodeCopied] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const [lobbyTab, setLobbyTab] = useState<"duo" | "solo">("duo");
  const [lobbyDeckTab, setLobbyDeckTab] = useState<"frame" | "film">("frame");

  // Mode: "lobby" | "solo" | "duo"
  const [boothMode, setBoothMode] = useState<"lobby" | "solo" | "duo">(() => {
    if (initialSessionId) return "duo";
    if (initialMode === "solo") return "solo";
    return "lobby";
  });

  const [boothCode, setBoothCode] = useState<string>(() => {
    if (initialSessionId) return initialSessionId.toUpperCase();
    return "";
  });

  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  // Screen flow: "capture" | "result"
  const [screen, setScreen] = useState<"capture" | "result">("capture");

  // Camera and controls state
  const [zoom, setZoom] = useState<0.5 | 1 | 2>(1);
  const zoomScale = zoom === 0.5 ? 0.85 : zoom === 2 ? 1.6 : 1;
  const isMirrored = true;
  const [flashEnabled, setFlashEnabled] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [activeFilter, setActiveFilter] = useState<BoothFilterKey>("none");
  const [selectedBackground, setSelectedBackground] = useState<BackgroundTheme>("grid");

  // Popovers
  const [showBgTray, setShowBgTray] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Capture sequence state
  const [isCapturing, setIsCapturing] = useState(false);
  const [currentShotIndex, setCurrentShotIndex] = useState(0);
  const [countdownNumber, setCountdownNumber] = useState<number | null>(null);
  const [screenFlash, setScreenFlash] = useState(false);
  const [capturedFrames, setCapturedFrames] = useState<string[]>([]);
  const [captureError, setCaptureError] = useState<string | null>(null);

  // Result strip state
  const [selectedStripStyle, setSelectedStripStyle] = useState<StripStyleKey>("strawberry_cafe");
  const [resultFilter, setResultFilter] = useState<BoothFilterKey>("none");
  const [renderedStrip, setRenderedStrip] = useState<{ url: string; style: StripStyleKey; filter: BoothFilterKey } | null>(null);
  const [printError, setPrintError] = useState(false);
  const [renderAttempt, setRenderAttempt] = useState(0);
  const [captureDateStr, setCaptureDateStr] = useState<string>(() => formatBoothDate());
  const bgTrayRef = useRef<HTMLDivElement | null>(null);
  const [printTake, setPrintTake] = useState(0);
  const [curtain, setCurtain] = useState<"closed" | "opening" | "open">("closed");
  const printIsCurrent = renderedStrip?.style === selectedStripStyle && renderedStrip.filter === resultFilter;

  const [showShareModal, setShowShareModal] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const shareDialogRef = useRef<HTMLDialogElement | null>(null);
  const copyLinkRef = useRef<HTMLButtonElement | null>(null);
  const inviteInputRef = useRef<HTMLInputElement | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const openCurtainRef = useRef<HTMLButtonElement | null>(null);
  const boothMainRef = useRef<HTMLElement | null>(null);
  const captureRunRef = useRef(0);
  const captureInProgressRef = useRef(false);
  const runCaptureFlowRef = useRef<(shotIndex?: number) => void>(() => {});
  const handlePartnerCapture = useCallback((shotIndex?: number) => runCaptureFlowRef.current(shotIndex), []);

  const activeDuoRoomId = boothMode === "duo" ? (boothCode || null) : null;

  const {
    localVideoRef, remoteVideoRef, getLocalCamera, getPartnerCamera,
    updateLocalCamera, updatePartnerCamera, cameraState, cameraError, startCamera,
    microphoneState, microphoneError, toggleMicrophone, connectionState,
    partnerCameraReady, partnerReadyToCapture, partnerName, reconnect, notifyPartnerCapture,
  } = useLensBoothMedia({
    roomId: activeDuoRoomId,
    displayName: profile?.display_name || "Partner",
    captureOpen: curtain === "open" && (boothMode === "duo" || (boothMode === "solo" && screen === "capture")),
    onPartnerCapture: handlePartnerCapture,
  });
  const partnerDisplayName = partnerName || partner?.display_name || "your partner";
  const canCapture = cameraState === "ready" && (boothMode !== "duo" || (partnerCameraReady && partnerReadyToCapture));

  // Broadcast our fresh random session code to our linked partner while waiting,
  // and detect if our partner already started a live booth so we can join with 1 tap.
  const lobbyChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lobbySubscribedRef = useRef(false);
  useEffect(() => {
    if (!pair?.id || !user?.id) {
      setPartnerLiveBooth(null);
      return;
    }
    let active = true;
    const channel = supabase.channel(`booth-pair-lobby-${pair.id}`, {
      config: { presence: { key: user.id } },
    });
    lobbyChannelRef.current = channel;
    lobbySubscribedRef.current = false;

    const readPresence = () => {
      if (!active) return;
      const state = channel.presenceState() as Record<
        string,
        Array<{ activeCode?: string | null; hostName?: string }>
      >;
      let found: { code: string; hostName: string } | null = null;
      for (const [key, presences] of Object.entries(state)) {
        if (key === user.id) continue;
        for (const p of presences) {
          const valid = normalizeBoothCode(p.activeCode ?? null);
          if (valid) {
            found = { code: valid, hostName: p.hostName || partner?.display_name || "Your partner" };
            break;
          }
        }
        if (found) break;
      }
      setPartnerLiveBooth(found);
    };

    channel
      .on("presence", { event: "sync" }, readPresence)
      .on("presence", { event: "join" }, readPresence)
      .on("presence", { event: "leave" }, readPresence)
      .subscribe(async (status: string) => {
        if (!active || status !== "SUBSCRIBED") return;
        lobbySubscribedRef.current = true;
        const waitingCode = boothMode === "duo" && boothCode && !partnerCameraReady ? boothCode : null;
        await channel.track({
          activeCode: waitingCode,
          hostName: profile?.display_name || "Your partner",
        }).catch(() => {});
      });

    return () => {
      active = false;
      lobbySubscribedRef.current = false;
      lobbyChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair?.id, user?.id, supabase]);

  useEffect(() => {
    const channel = lobbyChannelRef.current;
    if (!channel || !lobbySubscribedRef.current) return;
    const waitingCode = boothMode === "duo" && boothCode && !partnerCameraReady ? boothCode : null;
    void channel.track({
      activeCode: waitingCode,
      hostName: profile?.display_name || "Your partner",
    }).catch(() => {});
  }, [boothMode, boothCode, partnerCameraReady, profile?.display_name]);

  useEffect(() => () => {
    captureRunRef.current++;
  }, []);

  useEffect(() => {
    if (boothMode !== "lobby") containerRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [boothMode, screen]);

  useEffect(() => {
    if (curtain === "closed") openCurtainRef.current?.focus({ preventScroll: true });
    if (curtain === "open") boothMainRef.current?.focus({ preventScroll: true });
  }, [curtain]);

  useEffect(() => {
    if (curtain !== "opening") return;
    const timeout = window.setTimeout(() => setCurtain("open"), 1400);
    return () => window.clearTimeout(timeout);
  }, [curtain]);

  // Sync fullscreen icon if user exits with Esc
  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  // Close backdrop tray on outside click or Escape
  useEffect(() => {
    if (!showBgTray) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowBgTray(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (bgTrayRef.current && !bgTrayRef.current.contains(e.target as Node)) {
        setShowBgTray(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [showBgTray]);

  const isShareModalOpen = showShareModal && !partnerCameraReady;

  useEffect(() => {
    if (!isShareModalOpen || curtain !== "open") return;
    const dialog = shareDialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    copyLinkRef.current?.focus();
    return () => dialog.close();
  }, [curtain, isShareModalOpen]);

  useEffect(() => {
    if (!isShareModalOpen || !copyFailed) return;
    inviteInputRef.current?.focus();
    inviteInputRef.current?.select();
  }, [copyFailed, isShareModalOpen]);

  const currentFilterObj = BOOTH_FILTERS.find((f) => f.key === activeFilter) || BOOTH_FILTERS[0];
  const currentResultFilterObj = BOOTH_FILTERS.find((f) => f.key === resultFilter) || BOOTH_FILTERS[0];

  // Synthesize camera shutter click sound
  const playShutterSound = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.12);

      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => { void ctx.close().catch(() => {}); };
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {
      // Audio autoplay policy
    }
  }, []);

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement && containerRef.current.requestFullscreen) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const captureFrame = useCallback((localCamera: HTMLVideoElement, partnerCamera?: HTMLVideoElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = partnerCamera ? 800 : 960;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The booth couldn’t draw this photo. Please try again.");

    const localWidth = partnerCamera ? canvas.width / 2 : canvas.width;
    ctx.save();
    if (isMirrored) {
      ctx.translate(localWidth, 0);
      ctx.scale(-1, 1);
    }
    drawImageCover(ctx, localCamera, 0, 0, localWidth, canvas.height, zoomScale);
    ctx.restore();

    if (partnerCamera) {
      drawImageCover(ctx, partnerCamera, localWidth, 0, localWidth, canvas.height, zoomScale);
    }

    return canvas.toDataURL("image/jpeg", 0.95);
  }, [isMirrored, zoomScale]);

  const resetCapture = () => {
    setShowBgTray(false);
    setShowShareModal(false);
    setCopyFailed(false);
    setIsCopied(false);
    setRenderedStrip(null);
    setPrintError(false);
    captureRunRef.current++;
    captureInProgressRef.current = false;
    setIsCapturing(false);
    setCountdownNumber(null);
    setScreenFlash(false);
    setCaptureError(null);
    setCapturedFrames([]);
  };

  const runCaptureFlow = useCallback(async (announceToPartner = false, shotIndex?: number) => {
    if (captureInProgressRef.current || (shotIndex !== undefined && capturedFrames.length !== 3)) return;
    const isDuo = boothMode === "duo";
    if (!getLocalCamera() || (isDuo && !getPartnerCamera())) {
      setCaptureError(isDuo
        ? "Wait until both cameras are ready, then try again."
        : "Wait until your camera is ready, then try again.");
      return;
    }

    const run = ++captureRunRef.current;
    const current = () => run === captureRunRef.current;
    const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    captureInProgressRef.current = true;
    setIsCapturing(true);
    setCaptureError(null);
    if (shotIndex === undefined) setCapturedFrames([]);
    setShowBgTray(false);

    try {
      if (announceToPartner && isDuo && !(await notifyPartnerCapture(shotIndex))) {
        throw new Error("The booth couldn’t reach your partner. Reconnect and try again.");
      }
      if (!current()) return;

      const shots = shotIndex === undefined ? [] : [...capturedFrames];
      const requestedShots = shotIndex === undefined ? [0, 1, 2] : [shotIndex];
      for (const shotIdx of requestedShots) {
        setCurrentShotIndex(shotIdx);
        for (let count = 3; count > 0; count--) {
          setCountdownNumber(count);
          await wait(900);
          if (!current()) return;
        }

        setCountdownNumber(0);
        await wait(350);
        if (!current()) return;
        setCountdownNumber(null);

        const localCamera = getLocalCamera();
        const partnerCamera = isDuo ? getPartnerCamera() : null;
        if (!localCamera || (isDuo && !partnerCamera)) {
          throw new Error(isDuo
            ? "A camera dropped out. Reconnect both cameras and start the strip again."
            : "Your camera dropped out. Reconnect it and start the strip again.");
        }
        shots[shotIdx] = captureFrame(localCamera, partnerCamera ?? undefined);
        setCapturedFrames([...shots]);
        if (!isMuted) playShutterSound();
        if (flashEnabled) {
          setScreenFlash(true);
          setTimeout(() => { if (current()) setScreenFlash(false); }, 240);
        }
        if (requestedShots.length > 1 && shotIdx < 2) {
          await wait(1200);
          if (!current()) return;
        }
      }

      if (shotIndex === undefined) {
        await wait(400);
        if (!current()) return;
        setPrintError(false);
        setCaptureDateStr(formatBoothDate());
        setResultFilter(activeFilter);
        setScreen("result");
      }
    } catch (error) {
      if (!current()) return;
      setCapturedFrames(capturedFrames);
      setCaptureError(error instanceof Error ? error.message : "The booth couldn’t capture your strip. Try again.");
    } finally {
      if (current()) {
        captureInProgressRef.current = false;
        setIsCapturing(false);
        setCountdownNumber(null);
      }
    }
  }, [boothMode, getLocalCamera, getPartnerCamera, notifyPartnerCapture, captureFrame, isMuted, playShutterSound, flashEnabled, capturedFrames, activeFilter]);

  useEffect(() => {
    runCaptureFlowRef.current = (shotIndex) => { void runCaptureFlow(false, shotIndex); };
  }, [runCaptureFlow]);

  // Load image helper for canvas export
  const loadImageAsync = (src: string): Promise<HTMLImageElement | null> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  };

  // Compose the full-size collectible Pairfect strip used by both the print reveal and download.
  const renderStripToCanvas = useCallback(async (): Promise<HTMLCanvasElement> => {
    const filterCss = currentResultFilterObj.css;

    if (capturedFrames.length !== 3) throw new Error("All three photos are needed to print.");
    if (typeof document !== "undefined" && document.fonts?.ready) {
      await document.fonts.ready.catch(() => {});
    }
    const loadedImages = await Promise.all(capturedFrames.map(loadImageAsync));
    if (loadedImages.some((image) => image === null)) throw new Error("A captured photo could not be read.");

    return renderPairfectStripCanvas(
      loadedImages as HTMLImageElement[],
      selectedStripStyle,
      filterCss,
      captureDateStr
    );
  }, [capturedFrames, selectedStripStyle, currentResultFilterObj.css, captureDateStr]);

  useEffect(() => {
    if (screen !== "result") return;
    let cancelled = false;
    async function preparePrint() {
      try {
        const canvas = await renderStripToCanvas();
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((image) => image ? resolve(image) : reject(new Error("PNG export failed.")), "image/png");
        });
        if (!cancelled) {
          setRenderedStrip({ url: URL.createObjectURL(blob), style: selectedStripStyle, filter: resultFilter });
          setPrintError(false);
        }
      } catch {
        if (!cancelled) setPrintError(true);
      }
    }
    void preparePrint();
    return () => { cancelled = true; };
  }, [renderStripToCanvas, renderAttempt, resultFilter, screen, selectedStripStyle]);

  const stripUrl = renderedStrip?.url;
  useEffect(() => () => {
    if (stripUrl) URL.revokeObjectURL(stripUrl);
  }, [stripUrl]);

  useEffect(() => {
    if (stripUrl && boothMode === "duo" && pair?.status === "active") {
      trackActivationEvent("first_duo_strip_created", pair.id);
    }
  }, [stripUrl, boothMode, pair?.id, pair?.status]);

  const handleShareStrip = useCallback(async () => {
    if (!printIsCurrent || !renderedStrip) return;
    try {
      const response = await fetch(renderedStrip.url);
      const blob = await response.blob();
      const file = new File([blob], "pairfect-photostrip.png", { type: "image/png" });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (typeof nav.share === "function" && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          title: "Our Pairfect Photo Strip",
          text: "Made together on pairfect.site",
          files: [file],
        });
        trackRitualCompleted("photobooth_shared", { style: selectedStripStyle, mode: boothMode });
        return;
      }
      if (typeof navigator.clipboard?.writeText === "function") {
        await navigator.clipboard.writeText("https://pairfect.site/photo-booth");
        toast.success("Photo Booth link copied! Download your strip to post.");
        trackRitualCompleted("photobooth_shared", { style: selectedStripStyle, mode: boothMode, method: "link" });
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      toast.error("Couldn't open share sheet — tap Download Keepsake Strip instead.");
    }
  }, [boothMode, printIsCurrent, renderedStrip, selectedStripStyle]);

  const handleRetake = () => {
    setCaptureError(null);
    setRenderedStrip(null);
    setActiveFilter(resultFilter);
    setScreen("capture");
  };

  const handlePrintStrip = () => {
    if (captureInProgressRef.current || capturedFrames.length !== 3) return;
    setPrintError(false);
    setCaptureDateStr(formatBoothDate());
    setResultFilter(activeFilter);
    setScreen("result");
  };

  // Mode selection and navigation handlers
  const handleStartSolo = () => {
    resetCapture();
    setBoothMode("solo");
    setScreen("capture");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + "?mode=solo");
    }
  };

  const nextUniqueBoothCode = (exclude?: string) => {
    let code = generateBoothCode();
    for (let i = 0; i < 6 && exclude && code === exclude; i++) {
      code = generateBoothCode();
    }
    return code;
  };

  const handleStartDuoWithCode = () => {
    resetCapture();
    const code = nextUniqueBoothCode(boothCode);
    setBoothCode(code);
    setBoothMode("duo");
    setScreen("capture");
    setShowShareModal(true);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + `?mode=duo#booth=${code}`);
    }
  };

  const handleRollNewBoothCode = () => {
    const code = nextUniqueBoothCode(boothCode);
    setBoothCode(code);
    setIsCodeCopied(false);
    setIsCopied(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + `?mode=duo#booth=${code}`);
    }
    toast.success(`Fresh booth code ${code} ready`);
  };

  const joinBoothByCode = (rawCode: string) => {
    const clean = normalizeBoothCode(rawCode);
    if (!clean) {
      setJoinError("Enter the 4-character booth code, or open the full invitation link.");
      return;
    }
    resetCapture();
    setJoinError(null);
    setShowShareModal(false);
    setBoothCode(clean);
    setBoothMode("duo");
    setScreen("capture");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + `#booth=${clean}`);
    }
  };

  const handleJoinDuoWithCode = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    joinBoothByCode(joinCodeInput);
  };

  const handleBackToLobby = () => {
    resetCapture();
    setBoothMode("lobby");
    setScreen("capture");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  const displayBoothCode = activeDuoRoomId || boothCode || "";

  // Get full invite URL for Duo mode
  const getInviteUrl = () => {
    if (typeof window === "undefined") return "";
    if (!displayBoothCode) {
      return `${window.location.origin}/photo-booth?mode=duo`;
    }
    return `${window.location.origin}/photo-booth?mode=duo#booth=${displayBoothCode}`;
  };

  const handleCopyBoothCode = async () => {
    if (!displayBoothCode) return;
    try {
      await navigator.clipboard.writeText(displayBoothCode);
      setIsCodeCopied(true);
      toast.success(`Booth code ${displayBoothCode} copied!`);
      setTimeout(() => setIsCodeCopied(false), 2200);
    } catch {
      setShowShareModal(true);
    }
  };

  // Share room link handler
  const handleCopyShareLink = async () => {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(getInviteUrl());
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      setIsCopied(false);
      setCopyFailed(true);
      setShowShareModal(true);
    }
  };

  const handleOpenCurtain = () => {
    if (initialMode === "duo" && boothMode === "lobby") handleStartDuoWithCode();
    setCurtain("opening");
  };

  const background = BACKGROUND_OPTIONS.find(option => option.key === selectedBackground) ?? BACKGROUND_OPTIONS[0];
  return (
    <>
      {curtain !== "open" && (
        <section className={curtainStyles.viewport} aria-label="Photobooth entrance" data-state={curtain}>
          <div className={curtainStyles.panel} aria-hidden="true">
            <div className={curtainStyles.fabric} onAnimationEnd={() => setCurtain("open")} />
          </div>
          <div className={`${curtainStyles.panel} ${curtainStyles.right}`} aria-hidden="true">
            <div className={curtainStyles.fabric} />
          </div>
          {curtain === "closed" && (
            <>
              {onExit ? (
                <button type="button" onClick={onExit} className={curtainStyles.back} aria-label="Back to Dashboard">
                  <ArrowLeft size={18} aria-hidden="true" />
                </button>
              ) : (
                <Link href="/dashboard" className={curtainStyles.back} aria-label="Back to Dashboard">
                  <ArrowLeft size={18} aria-hidden="true" />
                </Link>
              )}
              <button
                ref={openCurtainRef}
                type="button"
                className={curtainStyles.open}
                onClick={handleOpenCurtain}
              >
                Tap here to open the curtains
              </button>
            </>
          )}
        </section>
      )}

    <div
      ref={containerRef}
      inert={curtain !== "open"}
      aria-hidden={curtain !== "open"}
      className={`min-h-screen relative flex flex-col justify-between transition-colors duration-300 ${background.className}`}
    >

      {/* Screen White Flash (skipped under prefers-reduced-motion) */}
      <AnimatePresence>
        {screenFlash && !prefersReducedMotion && (
          <motion.div
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 bg-white z-50 pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* Top Header Bar */}
      <header className="w-full max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {boothMode !== "lobby" ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              aria-label="Return to photo booth lobby"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#F5CAD6] hover:border-[#E8527D] text-[#26161F] flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E8527D]"
              title="Return to lobby"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : onExit ? (
            <button
              type="button"
              onClick={onExit}
              aria-label="Back to dashboard"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#F5CAD6] hover:border-[#E8527D] text-[#26161F] flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E8527D]"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <Link
              href="/dashboard"
              aria-label="Back to dashboard"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#F5CAD6] hover:border-[#E8527D] text-[#26161F] flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E8527D]"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
          )}
          <PairfectMark size={24} className="shrink-0" />
          <h1 className="font-heading text-base sm:text-lg font-bold tracking-tight text-[var(--text)]">
            Photo Booth
          </h1>
        </div>

        {/* Room / Partner Indicator & Backdrop Trigger */}
        <div className="flex items-center gap-2">
          {boothMode === "lobby" ? (
            partner?.display_name ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFE8F0] border border-[#F5CAD6] text-[#B8325C] text-xs font-sans font-semibold max-sm:hidden">
                <PikaIcon icon={HeartDuoStrokeIcon} size={14} className="text-[#E8527D]" />
                <span>Paired with {partner.display_name}</span>
              </div>
            ) : null
          ) : boothMode === "solo" ? (
            <>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 border border-[#EAD4DC] text-[#3D2432] text-xs font-sans font-medium max-sm:hidden">
                <User className="w-3.5 h-3.5 text-[#7B5D6B]" />
                <span>Solo Booth</span>
              </div>
              <button
                onClick={handleStartDuoWithCode}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#FFF5F8] border border-[#F0CAD6] text-xs font-semibold text-[#3D2432] shadow-xs cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97]"
              >
                <Users className="w-3.5 h-3.5 text-[#E8527D]" />
                <span>Switch to Duo</span>
              </button>
            </>
          ) : (
            <>
              {partnerCameraReady ? (
                <div className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-sans font-medium shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 motion-safe:animate-pulse shrink-0" />
                  <span className="max-sm:hidden">{profile?.display_name ? `${profile.display_name} & ${partnerDisplayName}` : partnerDisplayName} · Connected</span>
                  <span className="sm:hidden">Live</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-sans font-medium">
                  <span className="w-2 h-2 rounded-full bg-amber-500 motion-safe:animate-pulse shrink-0" />
                  <span className="max-sm:hidden">Waiting for partner</span>
                  <span className="sm:hidden">Waiting</span>
                </div>
              )}

              {displayBoothCode && (
                <button
                  type="button"
                  onClick={() => void handleCopyBoothCode()}
                  title="Copy 4-character booth code"
                  aria-label={`Copy booth code ${displayBoothCode}`}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#FFF5F8] hover:bg-[#FFE8F0] border border-[#F0CAD6] text-xs font-mono font-bold tracking-widest text-[#B8325C] shadow-xs cursor-pointer transition-colors"
                >
                  <span>{displayBoothCode}</span>
                  {isCodeCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3 text-[#E8527D]" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-white hover:bg-[#FFF5F8] border border-[#F0CAD6] text-xs font-semibold text-[#3D2432] shadow-xs cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#E8527D]"
              >
                <Share2 className="w-3.5 h-3.5 text-[#E8527D]" />
                <span>Invite</span>
              </button>
            </>
          )}

          {/* Backdrop switcher trigger */}
          <div ref={bgTrayRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setShowBgTray(!showBgTray);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/95 hover:bg-[#FFF5F8] border border-[#F0CAD6] text-[#4C2F3E] text-xs font-sans font-medium shadow-xs cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#E8527D]"
              title="Canvas backdrop"
              aria-label="Canvas backdrop"
              aria-expanded={showBgTray}
            >
              <PikaIcon icon={LayerTwoDuoStrokeIcon} size={15} className="text-[#E8527D]" />
              <span className="max-sm:hidden">Backdrop</span>
            </button>

            <AnimatePresence>
              {showBgTray && (
                <motion.div
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                  className="absolute top-12 right-0 z-40 bg-white border border-[#F0D5DF] rounded-2xl p-2.5 shadow-[0_16px_40px_-12px_rgba(61,28,44,0.18)] flex flex-col gap-1 w-48"
                >
                  <div className="flex items-center justify-between px-1.5 pb-1.5 border-b border-[#F5E6EC]">
                    <span className="text-[11px] font-sans font-semibold text-[#6B4E5D]">
                      Studio backdrop
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBgTray(false)}
                      aria-label="Close canvas background"
                      className="text-[#6B4E5D] hover:text-[#26161F] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {BACKGROUND_OPTIONS.map((bg) => (
                    <button
                      key={bg.key}
                      type="button"
                      onClick={() => {
                        setSelectedBackground(bg.key);
                        setShowBgTray(false);
                      }}
                      className={`flex items-center gap-2.5 text-left px-2.5 py-2 rounded-xl text-xs font-sans font-medium cursor-pointer transition-colors ${
                        selectedBackground === bg.key
                          ? "bg-[#1E171C] text-white font-semibold"
                          : "text-[#4C2F3E] hover:bg-[#FFF2F6]"
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full border shrink-0 ${BACKGROUND_SWATCHES[bg.key]}`} />
                      <span>{bg.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* ════════════════════════════════════════════════════════════════════════
          SCREEN 1: CUTESY PAIRFECT BOUTIQUE PHOTO BOOTH LOBBY
          ════════════════════════════════════════════════════════════════════════ */}
      {screen === "capture" && boothMode === "lobby" && (() => {
        const activeStyleIdx = STRIP_STYLE_OPTIONS.findIndex((opt) => opt.key === selectedStripStyle);
        const safeStyleIdx = activeStyleIdx === -1 ? 0 : activeStyleIdx;
        const currentStyleOpt = STRIP_STYLE_OPTIONS[safeStyleIdx];
        const prevStyleOpt =
          STRIP_STYLE_OPTIONS[(safeStyleIdx - 1 + STRIP_STYLE_OPTIONS.length) % STRIP_STYLE_OPTIONS.length];
        const nextStyleOpt = STRIP_STYLE_OPTIONS[(safeStyleIdx + 1) % STRIP_STYLE_OPTIONS.length];
        const activeFilterLabel = currentFilterObj.key === "none" ? "Natural" : currentFilterObj.label;

        return (
          <main
            ref={boothMainRef}
            tabIndex={-1}
            className="flex-1 flex items-center justify-center px-4 py-5 sm:py-8 max-w-5xl mx-auto w-full focus:outline-none"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center w-full">
              {/* LEFT COLUMN: Cutesy Pairfect Photo Booth Cabinet + Interactive Strip Fan */}
              <motion.section
                aria-label="Pairfect photo booth strip customizer"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, ease: [0.23, 1, 0.32, 1] }}
                className="lg:col-span-6 w-full max-w-[468px] mx-auto"
              >
                <div className="relative rounded-[32px] bg-[#FFFDFB] border border-[#ECCAD5] shadow-[0_24px_60px_-20px_rgba(61,28,44,0.16),0_4px_14px_rgba(61,28,44,0.05)] p-3.5 sm:p-4 overflow-hidden">
                  {/* Cutesy Striped Strawberry-Cream Café Awning Crown */}
                  <div
                    aria-hidden="true"
                    className="-mx-3.5 sm:-mx-4 -mt-3.5 sm:-mt-4 mb-3 flex h-4 overflow-hidden"
                  >
                    {Array.from({ length: 11 }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`flex-1 h-full rounded-b-full border-b border-[#F2A7BE] ${
                          idx % 2 === 0 ? "bg-[#FF759B]" : "bg-[#FFF7FA]"
                        }`}
                      />
                    ))}
                  </div>

                  {/* Illuminated Boutique Marquee Sign */}
                  <div className="rounded-[20px] bg-[#1E171C] px-4 py-2.5 flex items-center justify-between border border-white/10 shadow-inner">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-[#FFD9A8] shadow-[0_0_8px_rgba(255,217,168,0.85)]" />
                      <span className="font-heading text-[11px] font-bold tracking-[0.22em] text-[#FFF5F8] uppercase">
                        Photo Booth
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] tracking-[0.14em] text-[#F4B8CB] uppercase">
                        {currentStyleOpt.label}
                      </span>
                      <span className="w-2 h-2 rounded-full bg-[#FFD9A8] shadow-[0_0_8px_rgba(255,217,168,0.85)]" />
                    </div>
                  </div>

                  {/* Recessed Velvet Booth Chamber with Interactive Collectible Strip Fan */}
                  <div className="relative mt-2.5 rounded-[22px] bg-gradient-to-b from-[#2A1D24] via-[#20161C] to-[#161014] border border-[#3B2933] shadow-[inset_0_14px_30px_rgba(0,0,0,0.48)] px-4 pt-4 pb-5 overflow-hidden">
                    {/* Velvet curtain pleats framing the chamber */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-9 sm:w-11 opacity-90"
                      style={{
                        backgroundImage:
                          "repeating-linear-gradient(90deg, #7A1E43 0px, #A6335E 6px, #581230 12px)",
                        boxShadow: "inset -10px 0 18px rgba(0,0,0,0.5)",
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 w-9 sm:w-11 opacity-90"
                      style={{
                        backgroundImage:
                          "repeating-linear-gradient(90deg, #581230 0px, #A6335E 6px, #7A1E43 12px)",
                        boxShadow: "inset 10px 0 18px rgba(0,0,0,0.5)",
                      }}
                    />
                    {/* Flash bar + camera lens */}
                    <div className="relative z-10 flex items-center justify-center mb-3.5">
                      <div className="flex items-center gap-2.5 px-3 py-1 rounded-full bg-black/35 border border-white/10">
                        <span className="w-2 h-2 rounded-full bg-[#E8527D] shadow-[0_0_8px_#E8527D]" />
                        <div className="w-12 h-1.5 rounded-full bg-gradient-to-r from-[#FFF3E4]/35 via-[#FFFDF9]/95 to-[#FFF3E4]/35 shadow-[0_0_14px_rgba(255,244,228,0.65)]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#141013] border border-white/25 shadow-inner" />
                      </div>
                    </div>

                    {/* Interactive 3-Strip Collectible Fan (fixed height prevents layout shift!) */}
                    <div className="relative z-10 flex items-center justify-center h-[396px] sm:h-[404px]">
                      {/* Mobile quick-flip arrows */}
                      <button
                        type="button"
                        onClick={() => setSelectedStripStyle(prevStyleOpt.key)}
                        aria-label={`Previous strip frame: ${prevStyleOpt.label}`}
                        className="sm:hidden absolute left-1 z-30 w-9 h-9 rounded-full bg-black/45 border border-white/20 text-white flex items-center justify-center active:scale-95 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedStripStyle(nextStyleOpt.key)}
                        aria-label={`Next strip frame: ${nextStyleOpt.label}`}
                        className="sm:hidden absolute right-1 z-30 w-9 h-9 rounded-full bg-black/45 border border-white/20 text-white flex items-center justify-center active:scale-95 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      {/* Left peeking collectible strip */}
                      <motion.button
                        type="button"
                        onClick={() => setSelectedStripStyle(prevStyleOpt.key)}
                        aria-label={`Preview ${prevStyleOpt.label} strip`}
                        whileHover={prefersReducedMotion ? undefined : { x: -6, rotate: -11, scale: 1.02 }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                        className="hidden sm:block absolute left-3 sm:left-5 top-7 -rotate-[9deg] opacity-80 hover:opacity-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-[10px]"
                      >
                        <BoothStripPreview
                          styleKey={prevStyleOpt.key}
                          filterCss={currentFilterObj.css}
                          filterLabel={activeFilterLabel}
                          photos={PEEK_STRIP_PHOTOS_ALT}
                          reducedMotion
                          compact
                        />
                      </motion.button>

                      {/* Right peeking collectible strip */}
                      <motion.button
                        type="button"
                        onClick={() => setSelectedStripStyle(nextStyleOpt.key)}
                        aria-label={`Preview ${nextStyleOpt.label} strip`}
                        whileHover={prefersReducedMotion ? undefined : { x: 6, rotate: 11, scale: 1.02 }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                        className="hidden sm:block absolute right-3 sm:right-5 top-7 rotate-[9deg] opacity-80 hover:opacity-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-[10px]"
                      >
                        <BoothStripPreview
                          styleKey={nextStyleOpt.key}
                          filterCss={currentFilterObj.css}
                          filterLabel={activeFilterLabel}
                          photos={PEEK_STRIP_PHOTOS_ALT}
                          reducedMotion
                          compact
                        />
                      </motion.button>

                      {/* Front Active Collectible Strip with Instant Zero-Gap Spring Deal */}
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.div
                          key={selectedStripStyle}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 14, scale: 0.93, rotate: -4 }
                          }
                          animate={{
                            opacity: 1,
                            y: 0,
                            scale: 1,
                            rotate: -1.5,
                            transition: prefersReducedMotion
                              ? { duration: 0.1 }
                              : { type: "spring", stiffness: 400, damping: 28 },
                          }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0, transition: { duration: 0.08 } }
                              : {
                                  opacity: 0,
                                  y: -8,
                                  scale: 0.94,
                                  rotate: 2.5,
                                  transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] },
                                }
                          }
                          whileHover={prefersReducedMotion ? undefined : { rotate: 0, y: -4 }}
                          className="relative z-20"
                        >
                          <BoothStripPreview
                            styleKey={selectedStripStyle}
                            filterCss={currentFilterObj.css}
                            filterLabel={activeFilterLabel}
                            reducedMotion={Boolean(prefersReducedMotion)}
                          />
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Recessed Photo Print Slot */}
                  <div className="mt-3 rounded-[16px] bg-[#F8EFF2] border border-[#ECD6DE] px-3.5 py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="text-[11px] font-sans font-medium text-[#7B5D6B] shrink-0">
                        Print slot
                      </span>
                      <div
                        aria-hidden="true"
                        className="h-2 flex-1 max-w-[140px] rounded-full bg-[#241B20] shadow-[inset_0_2px_5px_rgba(0,0,0,0.7)] border-b border-white/60"
                      />
                    </div>
                    <span className="text-[11px] font-sans font-medium text-[#6B4E5D] shrink-0 hidden sm:inline">
                      Tap side strips to flip
                    </span>
                    <span className="text-[11px] font-sans font-medium text-[#6B4E5D] shrink-0 sm:hidden">
                      Tap arrows or pick below
                    </span>
                  </div>

                  {/* Compact Customizer Deck: Strip Frames | Film Stocks */}
                  <div className="mt-3 pt-3 border-t border-[#F4E3E9]">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div
                        role="tablist"
                        aria-label="Customize strip preview"
                        onKeyDown={(e) => {
                          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                            e.preventDefault();
                            setLobbyDeckTab((prev) => (prev === "frame" ? "film" : "frame"));
                          }
                        }}
                        className="inline-flex p-0.5 rounded-xl bg-[#F8ECF0] border border-[#F0D6DF]"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={lobbyDeckTab === "frame"}
                          onClick={() => setLobbyDeckTab("frame")}
                          className={`relative px-3.5 py-2 min-h-9 rounded-[10px] text-xs font-sans font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8527D] ${
                            lobbyDeckTab === "frame" ? "text-[#26161F]" : "text-[#806070] hover:text-[#3D2432]"
                          }`}
                        >
                          {lobbyDeckTab === "frame" && (
                            <motion.span
                              layoutId="lobbyDeckSwitch"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
                              }
                              className="absolute inset-0 rounded-[10px] bg-white shadow-2xs border border-[#F2DCE4]"
                            />
                          )}
                          <span className="relative z-10">Strip frame</span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={lobbyDeckTab === "film"}
                          onClick={() => setLobbyDeckTab("film")}
                          className={`relative px-3.5 py-2 min-h-9 rounded-[10px] text-xs font-sans font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8527D] ${
                            lobbyDeckTab === "film" ? "text-[#26161F]" : "text-[#806070] hover:text-[#3D2432]"
                          }`}
                        >
                          {lobbyDeckTab === "film" && (
                            <motion.span
                              layoutId="lobbyDeckSwitch"
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
                              }
                              className="absolute inset-0 rounded-[10px] bg-white shadow-2xs border border-[#F2DCE4]"
                            />
                          )}
                          <span className="relative z-10">Film stock</span>
                        </button>
                      </div>

                      <span className="text-[11px] font-sans font-medium text-[#6B4E5D]">
                        {lobbyDeckTab === "frame" ? currentStyleOpt.label : activeFilterLabel}
                      </span>
                    </div>

                    {lobbyDeckTab === "frame" ? (
                      <div
                        role="radiogroup"
                        aria-label="Choose collectible strip frame"
                        onKeyDown={(e) => {
                          if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                            e.preventDefault();
                            setSelectedStripStyle(nextStyleOpt.key);
                          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                            e.preventDefault();
                            setSelectedStripStyle(prevStyleOpt.key);
                          }
                        }}
                        className="grid grid-cols-2 sm:grid-cols-3 gap-1.5"
                      >
                        {STRIP_STYLE_OPTIONS.map((opt) => {
                          const isSelected = selectedStripStyle === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => setSelectedStripStyle(opt.key)}
                              className={`flex items-center gap-2 px-2 py-1.5 rounded-xl border text-left cursor-pointer transition-[transform,border-color,background-color] duration-150 active:scale-[0.97] ${
                                isSelected
                                  ? "bg-[#FFF2F6] border-[#E8527D] text-[#26161F] shadow-2xs"
                                  : "bg-[#FAF4F6] border-transparent hover:border-[#ECCAD5] text-[#5C3D4C]"
                              }`}
                            >
                              <StripThemeMiniThumb styleKey={opt.key} />
                              <span className="text-[11px] font-sans font-semibold leading-tight truncate">
                                {opt.shortLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div
                        role="radiogroup"
                        aria-label="Preview film stock"
                        onKeyDown={(e) => {
                          const idx = BOOTH_FILTERS.findIndex((item) => item.key === activeFilter);
                          if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                            e.preventDefault();
                            setActiveFilter(BOOTH_FILTERS[(idx + 1) % BOOTH_FILTERS.length].key);
                          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                            e.preventDefault();
                            setActiveFilter(BOOTH_FILTERS[(idx - 1 + BOOTH_FILTERS.length) % BOOTH_FILTERS.length].key);
                          }
                        }}
                        className="grid grid-cols-3 gap-1.5"
                      >
                        {BOOTH_FILTERS.map((f) => {
                          const isSelected = activeFilter === f.key;
                          const displayLabel = f.key === "none" ? "Natural" : f.label;
                          return (
                            <button
                              key={f.key}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => setActiveFilter(f.key)}
                              className={`relative px-2 py-2 rounded-xl text-xs font-sans font-medium text-center cursor-pointer transition-colors ${
                                isSelected
                                  ? "text-white"
                                  : "text-[#5C3D4C] bg-[#FAF2F5] hover:bg-[#F5E3EA]"
                              }`}
                            >
                              {isSelected && (
                                <motion.span
                                  layoutId="lobbyFilmPill"
                                  transition={
                                    prefersReducedMotion
                                      ? { duration: 0 }
                                      : { duration: 0.2, ease: [0.23, 1, 0.32, 1] }
                                  }
                                  className="absolute inset-0 rounded-xl bg-[#1E171C] shadow-xs"
                                />
                              )}
                              <span className="relative z-10">{displayLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </motion.section>

              {/* RIGHT COLUMN: Playful Couple Beans Greeter + Tactile Session Controls */}
              <motion.section
                initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, delay: 0.05, ease: [0.23, 1, 0.32, 1] }}
                className="lg:col-span-6 w-full max-w-[480px] mx-auto lg:mx-0"
              >
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <h2 className="text-3xl sm:text-[42px] font-heading font-extrabold text-[#26161F] tracking-tight leading-[1.08]">
                      Step inside the booth.
                    </h2>
                    <p className="mt-2.5 text-[15px] text-[#6B4E5D] font-sans leading-relaxed">
                      Pick a cute Pairfect frame, snap three timed poses, and keep your strip — solo or side-by-side.
                    </p>
                  </div>
                  <div className="shrink-0 hidden sm:block -mb-2">
                    <CoupleBeansMascot interactive={false} className="w-24 h-20" />
                  </div>
                </div>

                {/* Booth Control Console */}
                <div className="rounded-[28px] bg-white/95 border border-[#F0D5DF] shadow-[0_18px_46px_-22px_rgba(61,28,44,0.14)] p-5 sm:p-6">
                  {/* Segmented Mode Switch */}
                  <div
                    role="tablist"
                    aria-label="Choose photo booth mode"
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        setLobbyTab((prev) => (prev === "duo" ? "solo" : "duo"));
                      }
                    }}
                    className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#F9EEF2] border border-[#F1D8E1]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={lobbyTab === "duo"}
                      onClick={() => setLobbyTab("duo")}
                      className={`relative flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-heading font-bold cursor-pointer transition-colors ${
                        lobbyTab === "duo" ? "text-[#26161F]" : "text-[#7A5B6B] hover:text-[#3D2432]"
                      }`}
                    >
                      {lobbyTab === "duo" && (
                        <motion.span
                          layoutId="boothLobbyModeTab"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { duration: 0.2, ease: [0.23, 1, 0.32, 1] }
                          }
                          className="absolute inset-0 rounded-xl bg-white border border-[#F2DCE4] shadow-[0_2px_10px_rgba(61,28,44,0.08)]"
                        />
                      )}
                      <PikaIcon
                        icon={UserLoveHeartDuoStrokeIcon}
                        size={17}
                        className={`relative z-10 ${lobbyTab === "duo" ? "text-[#E8527D]" : "text-[#8E6D7C]"}`}
                      />
                      <span className="relative z-10">Duo Booth</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={lobbyTab === "solo"}
                      onClick={() => setLobbyTab("solo")}
                      className={`relative flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-heading font-bold cursor-pointer transition-colors ${
                        lobbyTab === "solo" ? "text-[#26161F]" : "text-[#7A5B6B] hover:text-[#3D2432]"
                      }`}
                    >
                      {lobbyTab === "solo" && (
                        <motion.span
                          layoutId="boothLobbyModeTab"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { duration: 0.2, ease: [0.23, 1, 0.32, 1] }
                          }
                          className="absolute inset-0 rounded-xl bg-white border border-[#F2DCE4] shadow-[0_2px_10px_rgba(61,28,44,0.08)]"
                        />
                      )}
                      <PikaIcon
                        icon={UserDuoStrokeIcon}
                        size={17}
                        className={`relative z-10 ${lobbyTab === "solo" ? "text-[#1E171C]" : "text-[#8E6D7C]"}`}
                      />
                      <span className="relative z-10">Solo Booth</span>
                    </button>
                  </div>

                  {/* Mode Content */}
                  <AnimatePresence mode="wait" initial={false}>
                    {lobbyTab === "duo" ? (
                      <motion.div
                        key="duo-panel"
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                        className="mt-5 space-y-4"
                      >
                        <p className="text-sm text-[#6B4E5D] font-sans leading-relaxed">
                          Start a fresh Duo booth with a unique 4-character code, or enter your partner&apos;s code to join.
                        </p>

                        {partnerLiveBooth && (
                          <button
                            type="button"
                            onClick={() => joinBoothByCode(partnerLiveBooth.code)}
                            className="w-full p-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors shadow-2xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs font-heading font-bold text-emerald-900">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 motion-safe:animate-pulse shrink-0" />
                                <span className="truncate">{partnerLiveBooth.hostName} is waiting in the booth</span>
                              </div>
                              <p className="text-[11px] font-mono text-emerald-700 mt-0.5 tracking-wider">
                                Live code: <strong>{partnerLiveBooth.code}</strong>
                              </p>
                            </div>
                            <span className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-heading font-bold shrink-0">
                              Join →
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={handleStartDuoWithCode}
                          className="w-full py-3.5 px-5 rounded-2xl bg-[#E8527D] hover:bg-[#D13D68] disabled:opacity-65 text-white text-[15px] font-heading font-bold flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_10px_24px_-8px_rgba(232,82,125,0.6)] transition-[transform,background-color] duration-150 active:scale-[0.97]"
                        >
                          <PikaIcon icon={CameraDuoStrokeIcon} size={18} className="text-white" />
                          <span>
                            {authLoading
                              ? "Preparing booth…"
                              : partnerLiveBooth
                              ? "Start a New Duo Session"
                              : "Start a Duo Session"}
                          </span>
                          <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} className="text-white/90" />
                        </button>

                        {/* Divider */}
                        <div className="relative flex items-center py-1">
                          <div className="flex-1 border-t border-[#F1DFE6]" />
                          <span className="px-3 text-xs font-sans text-[#6B4E5D]">
                            or join with a booth code
                          </span>
                          <div className="flex-1 border-t border-[#F1DFE6]" />
                        </div>

                        {/* Recessed Join-Code Bar */}
                        <form onSubmit={handleJoinDuoWithCode} className="space-y-1.5">
                          <div className="flex items-center gap-2 p-1.5 pl-3.5 rounded-2xl bg-[#FAF3F6] border border-[#ECD5DF] focus-within:border-[#E8527D] focus-within:ring-2 focus-within:ring-[#E8527D]/20 transition-all">
                            <PikaIcon
                              icon={KeyLeftDuoStrokeIcon}
                              size={16}
                              className="text-[#6B4E5D] shrink-0"
                            />
                            <input
                              type="text"
                              maxLength={BOOTH_CODE_LENGTH + 6}
                              aria-label="4-character booth code"
                              autoComplete="off"
                              value={joinCodeInput}
                              onChange={(e) => {
                                setJoinCodeInput(e.target.value.toUpperCase());
                                setJoinError(null);
                              }}
                              placeholder="Enter 4-character code (e.g. K7M9)"
                              className="min-w-0 flex-1 bg-transparent text-base sm:text-sm font-mono font-semibold uppercase tracking-wider text-[#26161F] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-[#6B4E5D]/80 focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={!normalizeBoothCode(joinCodeInput)}
                              className="px-4 py-2 rounded-xl bg-[#1E171C] hover:bg-[#32262E] text-white text-xs font-sans font-semibold disabled:opacity-35 cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#E8527D]"
                            >
                              Join
                            </button>
                          </div>
                          {joinCodeInput.trim().length > 0 && !normalizeBoothCode(joinCodeInput) && !joinError && (
                            <p className="text-[11px] font-sans text-[#6B4E5D] pl-1">
                              {joinCodeInput.replace(/[^A-Z0-9]/gi, "").length}/{BOOTH_CODE_LENGTH} characters
                            </p>
                          )}
                          {joinError && (
                            <p role="alert" className="text-xs text-[#D13D68] pl-1">
                              {joinError}
                            </p>
                          )}
                        </form>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="solo-panel"
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                        className="mt-5 space-y-4"
                      >
                        <p className="text-sm text-[#6B4E5D] font-sans leading-relaxed">
                          Take three portraits on your camera with your chosen frame and film stock, then print right away.
                        </p>

                        {/* Live Session Spec Row */}
                        <div className="grid grid-cols-3 divide-x divide-[#F1DFE6] rounded-2xl bg-[#FAF3F6] border border-[#F0DCE4] py-3">
                          <div className="px-3 text-center">
                            <p className="text-[11px] font-sans text-[#6B4E5D]">Frame</p>
                            <p className="text-xs font-heading font-bold text-[#26161F] mt-0.5 truncate">
                              {currentStyleOpt.shortLabel}
                            </p>
                          </div>
                          <div className="px-3 text-center">
                            <p className="text-[11px] font-sans text-[#6B4E5D]">Film stock</p>
                            <p className="text-xs font-heading font-bold text-[#26161F] mt-0.5 truncate">
                              {activeFilterLabel}
                            </p>
                          </div>
                          <div className="px-3 text-center">
                            <p className="text-[11px] font-sans text-[#6B4E5D]">Shots</p>
                            <p className="text-xs font-heading font-bold text-[#26161F] mt-0.5">
                              3 poses
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleStartSolo}
                          className="w-full py-3.5 px-5 rounded-2xl bg-[#1E171C] hover:bg-[#2F242B] text-white text-[15px] font-heading font-bold flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_10px_24px_-8px_rgba(30,23,28,0.4)] transition-[transform,background-color] duration-150 active:scale-[0.97]"
                        >
                          <PikaIcon icon={CameraDuoStrokeIcon} size={18} className="text-white" />
                          <span>Start Solo Session</span>
                          <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} className="text-white/90" />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Clean Factual Caption */}
                <p className="mt-4 text-center lg:text-left text-xs font-sans text-[#6B4E5D]">
                  6 collectible Pairfect frames · 6 vintage film looks · Instant download
                </p>
              </motion.section>
            </div>
          </main>
        );
      })()}

      {/* SCREEN 1: CAPTURE SCREEN (When boothMode === "solo" or "duo") */}
      {screen === "capture" && boothMode !== "lobby" && (
        <main ref={boothMainRef} tabIndex={-1} className="flex-1 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-6 sm:gap-8 px-4 py-2 max-w-6xl mx-auto w-full">
          <div className="flex-1 flex flex-col items-center w-full max-w-2xl sm:max-w-3xl">
            {/* Main Viewfinder Container */}
            <div className={`relative w-full aspect-[16/10] ${boothMode === "duo" && !partnerCameraReady ? "max-sm:aspect-[5/4]" : ""} bg-zinc-900 rounded-[28px] sm:rounded-[32px] overflow-hidden border border-black/10 shadow-[0_12px_40px_rgba(0,0,0,0.12)] flex items-center justify-center`}>
              {boothMode === "solo" ? (
                /* SOLO SINGLE CAMERA VIEWFINDER */
                <div className="relative w-full h-full overflow-hidden bg-zinc-900 flex items-center justify-center">
                  <video
                    ref={localVideoRef}
                    onCanPlay={updateLocalCamera}
                    onPlaying={updateLocalCamera}
                    onWaiting={updateLocalCamera}
                    onPause={updateLocalCamera}
                    autoPlay
                    playsInline
                    muted
                    style={{
                      transform: `${isMirrored ? "scaleX(-1)" : "none"} scale(${zoomScale})`,
                      filter: currentFilterObj.css,
                    }}
                    className="w-full h-full object-cover transition-transform duration-300"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-xs text-[11px] font-sans font-medium text-white/95 flex items-center gap-1.5">
                    <User className="w-3 h-3 text-[#FF8FAB]" />
                    <span>Solo Booth</span>
                  </div>
                </div>
              ) : (
                /* DUO 50/50 DUAL-SPLIT VIEWFINDER */
                <div className="w-full h-full grid grid-cols-2">
                  {/* Left Pane: You */}
                  <div className="relative w-full h-full overflow-hidden bg-zinc-900 border-r border-black/20 flex items-center justify-center">
                    <video
                      ref={localVideoRef}
                    onCanPlay={updateLocalCamera}
                    onPlaying={updateLocalCamera}
                    onWaiting={updateLocalCamera}
                    onPause={updateLocalCamera}
                      autoPlay
                      playsInline
                      muted
                      style={{
                        transform: `${isMirrored ? "scaleX(-1)" : "none"} scale(${zoomScale})`,
                        filter: currentFilterObj.css,
                      }}
                      className="w-full h-full object-cover transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-black/40 backdrop-blur-xs text-[10px] font-mono text-white/90">
                      You
                    </div>
                  </div>

                  {/* Right Pane: Partner or Friendly Waiting State */}
                  <div className="relative w-full h-full overflow-hidden bg-[#1B1419] flex items-center justify-center">
                    {/* P2P WebRTC Video Stream */}
                    <video
                      ref={remoteVideoRef}
                      onCanPlay={updatePartnerCamera}
                      onPlaying={updatePartnerCamera}
                      onWaiting={updatePartnerCamera}
                      onPause={updatePartnerCamera}
                      autoPlay
                      playsInline
                      muted={microphoneState !== "on"}
                      style={{
                        transform: `scale(${zoomScale})`,
                        filter: currentFilterObj.css,
                      }}
                      className={`w-full h-full object-cover transition-transform duration-300 ${
                        partnerCameraReady ? "opacity-100" : "opacity-0"
                      }`}
                    />

                    {!partnerCameraReady && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-2.5 sm:p-4 text-center bg-gradient-to-b from-[#251A22]/95 via-[#1D141B]/92 to-[#140E13]/95 text-white">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#E8527D]/20 border border-[#E8527D]/35 flex items-center justify-center mb-2 motion-safe:animate-pulse">
                          <Heart className="w-5 h-5 sm:w-6 sm:h-6 text-[#FF8FAB] fill-[#FF8FAB]" />
                        </div>
                        <p className="text-[11px] sm:text-sm font-semibold text-white/95 leading-snug">
                          {connectionState === "disconnected"
                            ? "Partner disconnected"
                            : connectionState === "connected"
                              ? "Waiting for camera"
                              : `Waiting for ${partnerDisplayName}`}
                        </p>
                        {displayBoothCode && (
                          <button
                            type="button"
                            onClick={() => void handleCopyBoothCode()}
                            className="mt-2 px-3 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white font-mono text-xs sm:text-sm font-bold tracking-[0.22em] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            title="Copy booth code"
                          >
                            <span className="text-[10px] font-sans font-medium tracking-normal text-white/75">Code</span>
                            <span>{displayBoothCode}</span>
                            {isCodeCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-300" />
                            ) : (
                              <Copy className="w-3 h-3 text-[#FF8FAB]" />
                            )}
                          </button>
                        )}
                        <div className="mt-2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleCopyShareLink}
                            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF2F6] text-[#26161F] text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#E8527D]" /> Copy Link
                              </>
                            )}
                          </button>
                        </div>
                        {connectionState === "disconnected" && (
                          <button type="button" onClick={reconnect} className="mt-1.5 text-[11px] text-white underline cursor-pointer">
                            Retry
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleStartSolo}
                          className="mt-2 text-[11px] text-[#E3C6D2] hover:text-white underline cursor-pointer"
                        >
                          Switch to Solo
                        </button>
                      </div>
                    )}

                    <div className="absolute top-3 right-3 max-w-[88%] inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-xs text-[10px] font-sans font-medium text-white/95 z-10">
                      <span className="truncate">{partnerDisplayName}</span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          partnerCameraReady ? "bg-emerald-400" : "bg-amber-400 motion-safe:animate-pulse"
                        }`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Countdown Overlay during capture sequence */}
              <AnimatePresence>
                {countdownNumber !== null && (
                  <motion.div
                    key={countdownNumber}
                    initial={prefersReducedMotion ? { opacity: 0 } : { scale: 1.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { scale: 0.85, opacity: 0 }}
                    transition={prefersReducedMotion ? { duration: 0.1 } : { type: "spring", stiffness: 420, damping: 26 }}
                    className="absolute inset-0 bg-black/35 backdrop-blur-xs flex flex-col items-center justify-center z-30 pointer-events-none"
                  >
                    <span className="font-display font-extrabold text-7xl sm:text-8xl text-white drop-shadow-lg">
                      {countdownNumber === 0 ? "♡" : countdownNumber}
                    </span>
                    <span className="text-white/90 font-mono text-xs uppercase tracking-widest mt-3">
                      Shot {currentShotIndex + 1} of 3
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Floating Expand Button (Bottom-Right inside viewfinder) */}
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                className="absolute bottom-3 right-3 bg-white hover:bg-[#FFF2F6] text-[#26161F] p-2 rounded-xl shadow-md z-20 cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#E8527D]"
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              {cameraState === "off" && (
                <div className={`absolute inset-y-0 left-0 z-10 grid place-items-center pointer-events-none ${boothMode === "duo" ? "w-1/2" : "w-full"}`}>
                  <button onClick={() => void startCamera()} className="pointer-events-auto rounded-xl bg-white px-3 py-2.5 font-semibold text-sm text-zinc-900 cursor-pointer">
                    Enable camera
                  </button>
                </div>
              )}
            </div>
            <div aria-live="polite" className="mt-2 flex flex-col items-center gap-1 px-2 text-center text-sm text-zinc-700 empty:hidden">
              {cameraError ? (
                <>
                  <p>{cameraError}</p>
                  <button onClick={() => void startCamera()} className="min-h-11 rounded-xl bg-white px-3 font-semibold cursor-pointer">Retry camera</button>
                </>
              ) : cameraState === "waiting" ? (
                <p>Waiting for camera access…</p>
              ) : microphoneError ? (
                <p>Booth audio couldn’t start. You can still take photos.</p>
              ) : null}
              {captureError && <p>{captureError}</p>}
            </div>

            {/* Floating Pairfect Capture Dock */}
            <div className="w-auto mx-auto mt-4 max-w-full px-3 sm:px-5 py-2.5 rounded-3xl sm:rounded-full bg-white/92 backdrop-blur-md border border-[#F0D5DF] shadow-[0_12px_32px_-12px_rgba(61,28,44,0.16)] flex flex-wrap items-center justify-center gap-2 sm:gap-3 z-20">
              {/* Speaker / Volume Button */}
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                aria-label={isMuted ? "Unmute shutter sound" : "Mute shutter sound"}
                aria-pressed={isMuted}
                className="w-10 h-10 rounded-full bg-white hover:bg-[#FFF2F6] border border-[#EAD4DC] text-[#3D2432] flex items-center justify-center shadow-2xs transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E8527D]"
                title={isMuted ? "Unmute sound" : "Mute sound"}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-[#8E6D7C]" /> : <Volume2 className="w-4 h-4 text-[#3D2432]" />}
              </button>

              {boothMode === "duo" && (
                <button
                  type="button"
                  onClick={() => void toggleMicrophone()}
                  disabled={microphoneState === "waiting"}
                  aria-label="Booth audio"
                  aria-pressed={microphoneState === "on"}
                  className="w-10 h-10 rounded-full bg-white hover:bg-[#FFF2F6] border border-[#EAD4DC] text-[#3D2432] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E8527D]"
                >
                  {microphoneState === "on" ? <Mic className="size-4 text-[#3D2432]" /> : <MicOff className="size-4 text-[#E8527D]" />}
                </button>
              )}

              {/* Centerpiece Pairfect Rose Shutter Button */}
              <button
                type="button"
                disabled={isCapturing || !canCapture}
                onClick={() => void runCaptureFlow(true)}
                className="h-12 px-5 sm:px-6 rounded-full bg-[#E8527D] hover:bg-[#D13D68] text-white font-heading font-bold text-sm shadow-[0_8px_22px_-6px_rgba(232,82,125,0.6)] flex items-center justify-center gap-2 cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97] ring-4 ring-[#E8527D]/15 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-[#E8527D]"
              >
                <Camera className="w-4 h-4" />
                <span>Capture 3 Snaps</span>
              </button>

              {/* Flash Button */}
              <button
                type="button"
                onClick={() => setFlashEnabled(!flashEnabled)}
                aria-label={flashEnabled ? "Disable screen flash" : "Enable screen flash"}
                aria-pressed={flashEnabled}
                className="w-10 h-10 rounded-full bg-white hover:bg-[#FFF2F6] border border-[#EAD4DC] text-[#3D2432] flex items-center justify-center shadow-2xs transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E8527D]"
                title={flashEnabled ? "Screen flash enabled" : "Screen flash disabled"}
              >
                {flashEnabled ? (
                  <Zap className="w-4 h-4 fill-amber-400 text-amber-500" />
                ) : (
                  <ZapOff className="w-4 h-4 text-[#8E6D7C]" />
                )}
              </button>

              {/* Zoom Selector Inside Dock */}
              <div className="flex items-center gap-0.5 bg-[#FAF2F5] rounded-full p-0.5 border border-[#EAD4DC]">
                {([0.5, 1, 2] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    aria-pressed={zoom === z}
                    onClick={() => setZoom(z)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-sans font-semibold cursor-pointer transition-colors ${
                      zoom === z
                        ? "bg-white text-[#26161F] shadow-2xs font-bold"
                        : "text-[#6B4E5D] hover:text-[#26161F]"
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>
            </div>

            {/* Film Look Carousel (fixed chevrons outside scrollable track) */}
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 mt-3 w-full">
              <button
                type="button"
                aria-label="Previous film stock"
                onClick={() => {
                  const idx = BOOTH_FILTERS.findIndex((f) => f.key === activeFilter);
                  const prevIdx = (idx - 1 + BOOTH_FILTERS.length) % BOOTH_FILTERS.length;
                  setActiveFilter(BOOTH_FILTERS[prevIdx].key);
                }}
                className="shrink-0 p-1.5 rounded-full text-[#6B4E5D] hover:text-[#26161F] hover:bg-white/80 transition-colors cursor-pointer"
                title="Previous look"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto py-1 px-1">
                {BOOTH_FILTERS.map((f) => {
                  const isActive = activeFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveFilter(f.key)}
                      className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-sans font-semibold cursor-pointer transition-colors border ${
                        isActive
                          ? "bg-[#1E171C] text-white border-[#1E171C] shadow-xs"
                          : "bg-white/90 text-[#4C2F3E] border-[#EED6DF] hover:border-[#E8527D]"
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Next film stock"
                onClick={() => {
                  const idx = BOOTH_FILTERS.findIndex((f) => f.key === activeFilter);
                  const nextIdx = (idx + 1) % BOOTH_FILTERS.length;
                  setActiveFilter(BOOTH_FILTERS[nextIdx].key);
                }}
                className="shrink-0 p-1.5 rounded-full text-[#6B4E5D] hover:text-[#26161F] hover:bg-white/80 transition-colors cursor-pointer"
                title="Next look"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Column: Live Pairfect Strip Dispenser (reflects chosen frame & film!) */}
          <div className="flex flex-col items-center w-full max-w-xs lg:w-64 shrink-0">
            <div className="w-full bg-[#FFFDFB] backdrop-blur-md rounded-[26px] p-3.5 border border-[#ECCAD5] shadow-[0_14px_38px_-14px_rgba(61,28,44,0.14)] flex flex-col items-center">
              {/* Active Frame Header + Quick Cycle */}
              <div className="w-full flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#F3E2E8]">
                <div className="flex items-center gap-2 min-w-0">
                  <StripThemeMiniThumb styleKey={selectedStripStyle} />
                  <div className="min-w-0">
                    <p className="text-[10px] font-sans text-[#6B4E5D]">Selected frame</p>
                    <p className="text-xs font-heading font-bold text-[#26161F] truncate">
                      {STRIP_STYLE_OPTIONS.find((opt) => opt.key === selectedStripStyle)?.label ?? "Berry Café"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const idx = STRIP_STYLE_OPTIONS.findIndex((opt) => opt.key === selectedStripStyle);
                    setSelectedStripStyle(STRIP_STYLE_OPTIONS[(idx + 1) % STRIP_STYLE_OPTIONS.length].key);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF1F4] hover:bg-[#F5E2E9] text-[11px] font-sans font-semibold text-[#4C2F3E] cursor-pointer transition-colors shrink-0"
                >
                  Switch
                </button>
              </div>

              {/* Recessed Print Slot */}
              <div className="w-full h-3.5 rounded-full bg-[#241B20] shadow-[inset_0_2px_5px_rgba(0,0,0,0.7)] mb-2.5" />

              {/* 3-Shot Live Film Preview Strip (with live filter applied!) */}
              <div
                className="w-full rounded-xl p-2.5 shadow-xs flex flex-col items-center gap-2 border"
                style={{
                  backgroundColor: STRIP_STYLE_OPTIONS.find((o) => o.key === selectedStripStyle)?.swatchBg ?? "#FFF4F7",
                  borderColor: STRIP_STYLE_OPTIONS.find((o) => o.key === selectedStripStyle)?.swatchBorder ?? "#F7B9CB",
                }}
              >
                {[0, 1, 2].map((idx) => {
                  const frame = capturedFrames[idx];
                  const isDarkStrip = selectedStripStyle === "retro_film";
                  return (
                    <div
                      key={idx}
                      className={`w-full aspect-[16/10] rounded-md overflow-hidden relative flex items-center justify-center border ${
                        isDarkStrip ? "bg-[#241D28] border-white/15" : "bg-white/80 border-black/10"
                      }`}
                    >
                      {frame ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={frame}
                          alt={`Snap ${idx + 1}`}
                          style={{ filter: currentFilterObj.css }}
                          className="w-full h-full object-cover transition-[filter] duration-200"
                        />
                      ) : (
                        <div className={`flex flex-col items-center gap-1 ${isDarkStrip ? "text-zinc-400" : "text-[#7B5D6B]"}`}>
                          <Camera className="w-4 h-4" />
                          <span className="text-[10px] font-sans font-medium">
                            Pose {idx + 1}
                          </span>
                        </div>
                      )}
                      {frame && capturedFrames.length === 3 && !isCapturing && (
                        <button
                          type="button"
                          disabled={!canCapture}
                          onClick={() => void runCaptureFlow(true, idx)}
                          aria-label={`Retake snap ${idx + 1}`}
                          className="absolute right-0 bottom-0 min-h-9 px-2.5 rounded-tl-lg bg-[#1E171C]/90 text-xs font-sans font-semibold text-white cursor-pointer disabled:opacity-50"
                        >
                          Retake
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Save & Print Button */}
              <button
                type="button"
                disabled={isCapturing || capturedFrames.length !== 3}
                onClick={handlePrintStrip}
                className="mt-3.5 w-full py-3 rounded-2xl bg-[#1E171C] hover:bg-[#31252D] text-white text-xs font-heading font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md transition-[transform,background-color] duration-150 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Printer className="w-3.5 h-3.5 text-[#FF8FAB]" />
                <span>Print Keepsake Strip</span>
              </button>
            </div>
          </div>
        </main>
      )}

      {screen === "result" && (
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-4">
          {renderedStrip ? (
            <BoothPrintTheater key={printTake} imageUrl={renderedStrip.url}>
          <div className="w-full min-w-0 max-w-md flex flex-col gap-6 pt-2">
            <div className="md:order-1">
                <a
                  href={printIsCurrent ? renderedStrip.url : undefined}
                  download={printIsCurrent ? "pairfect-photostrip.png" : undefined}
                  aria-disabled={!printIsCurrent}
                  aria-busy={!printIsCurrent}
                  onClick={(e) => {
                    if (!printIsCurrent) {
                      e.preventDefault();
                      return;
                    }
                    trackPhotoboothDownload(selectedStripStyle);
                    trackRitualCompleted("photobooth_downloaded", { style: selectedStripStyle, mode: boothMode });
                  }}
                  className={`w-full min-h-12 px-4 rounded-2xl bg-[#E8527D] hover:bg-[#D13D68] text-white font-heading font-bold text-sm shadow-[0_10px_24px_-8px_rgba(232,82,125,0.55)] flex items-center justify-center gap-2 transition-[opacity,transform,background-color] duration-150 active:scale-[0.97] ${
                    !printIsCurrent ? "opacity-60 pointer-events-none" : ""
                  }`}
                >
                  <Download className="size-4" aria-hidden="true" />
                  <span>{printIsCurrent ? "Download Keepsake Strip" : "Updating strip…"}</span>
                </a>
                <button
                  type="button"
                  disabled={!printIsCurrent}
                  onClick={() => void handleShareStrip()}
                  className="mt-2.5 w-full min-h-11 px-4 rounded-2xl bg-[#FFFDFB] hover:bg-[#FFE8F0] border border-[#F5CAD6] text-[#1F1619] font-sans font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Share2 className="size-4 text-[#E8527D]" aria-hidden="true" />
                  <span>Share to Story or WhatsApp</span>
                </button>
            </div>
            {/* Title (H2 so page keeps single H1) */}
            <div>
              <h2 className="font-heading font-extrabold text-3xl sm:text-4xl text-[#26161F] tracking-tight">
                Your strip is ready.
              </h2>
              <p className="text-sm font-sans text-[#6B4E5D] mt-1">
                Switch frames or film looks anytime before saving.
              </p>
            </div>

            {/* FILM STOCK SECTION */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-sans font-semibold text-[#6B4E5D]">
                  Film stock
                </span>
                <span className="text-xs font-sans font-semibold text-[#26161F]">
                  {currentResultFilterObj.label}
                </span>
              </div>
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {BOOTH_FILTERS.map((f) => {
                  const isSelected = resultFilter === f.key;
                  return (
                    <div key={f.key} className="flex flex-col items-center shrink-0">
                      <button
                        type="button"
                        aria-label={f.label}
                        aria-pressed={isSelected}
                        onClick={() => { setPrintError(false); setResultFilter(f.key); }}
                        className={`relative w-14 h-14 rounded-full overflow-hidden border-2 cursor-pointer transition-[transform,border-color] duration-150 active:scale-95 ${
                          isSelected
                            ? "border-[#E8527D] ring-2 ring-[#E8527D]/25 shadow-xs"
                            : "border-[#EED6DF] hover:border-[#D9A7BA]"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={capturedFrames[0]}
                          alt=""
                          style={{ filter: f.css }}
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <span
                        className={`text-[11px] font-sans mt-1.5 ${
                          isSelected ? "font-bold text-[#D13D68]" : "font-medium text-[#6B4E5D]"
                        }`}
                      >
                        {f.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* STRIP FRAME SECTION */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-sans font-semibold text-[#7B5D6B]">
                  Strip frame
                </span>
                <span className="text-xs font-sans font-semibold text-[#E8527D]">
                  {STRIP_STYLE_OPTIONS.find((opt) => opt.key === selectedStripStyle)?.label ?? "Berry Café"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {STRIP_STYLE_OPTIONS.map((opt) => {
                  const isSelected = selectedStripStyle === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setPrintError(false);
                        setSelectedStripStyle(opt.key);
                      }}
                      className={`rounded-2xl border-2 p-2.5 flex flex-col items-center gap-2 cursor-pointer transition-[transform,border-color,background-color] duration-150 active:scale-[0.97] ${
                        isSelected
                          ? "border-[#E8527D] bg-[#FFF4F7] shadow-xs"
                          : "border-[#EED8E1] bg-white hover:border-[#E2B4C5]"
                      }`}
                    >
                      <StripThemeMiniThumb styleKey={opt.key} />
                      <span
                        className={`text-xs font-sans font-semibold leading-tight text-center ${
                          isSelected ? "text-[#D13D68]" : "text-[#4C2F3E]"
                        }`}
                      >
                        {opt.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

              <div className="space-y-3 pt-2 md:order-last">
                <button
                  type="button"
                  disabled={!printIsCurrent}
                  onClick={() => setPrintTake(take => take + 1)}
                  className="w-full min-h-11 px-4 rounded-2xl bg-white hover:bg-[#FFF2F6] border border-[#EED6DF] text-[#3D2432] font-sans font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Printer className="size-4 text-[#E8527D]" aria-hidden="true" />
                  <span>Replay Print Animation</span>
                </button>
                <div className="flex flex-wrap items-center justify-center gap-4 text-sm font-sans text-[#6B4E5D]">
                  <button type="button" onClick={handleRetake} className="min-h-11 flex items-center gap-1.5 cursor-pointer hover:text-[#26161F]">
                    <RotateCcw className="size-4" aria-hidden="true" /> Retake Snaps
                  </button>
                  <button type="button" onClick={handleBackToLobby} className="min-h-11 flex items-center gap-1.5 cursor-pointer hover:text-[#26161F]">
                    <ArrowLeft className="size-4" aria-hidden="true" /> Back to Lobby
                  </button>
                </div>
              </div>
            </div>
            </BoothPrintTheater>
          ) : !printError && <p role="status" className="rounded-2xl bg-white px-4 py-20 text-center text-zinc-700">Preparing your print…</p>}
          {printError && (
            <div className="my-4 rounded-xl border border-rose-200 bg-white p-4 text-center text-zinc-800">
              <p role="alert">Your photos are still here. The booth couldn’t prepare the print.</p>
              <button className="mx-2 min-h-11 underline" onClick={() => { setPrintError(false); setRenderAttempt(attempt => attempt + 1); }}>Try Again</button>
              <button className="mx-2 min-h-11 underline" onClick={handleRetake}>Retake Snaps</button>
            </div>
          )}
        </main>
      )}

      {isShareModalOpen && curtain === "open" && (
        <dialog
          ref={shareDialogRef}
          aria-labelledby="booth-share-title"
          onCancel={(event) => {
            event.preventDefault();
            setShowShareModal(false);
          }}
          className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-auto rounded-[28px] border border-[#F0D5DF] bg-[#FFFDFB] p-5 text-[#26161F] shadow-[0_24px_60px_-18px_rgba(61,28,44,0.28)] backdrop:bg-black/40 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#FFE8F0] border border-[#F5CAD6] text-[#E8527D]">
              <Users className="size-5" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={() => setShowShareModal(false)}
              aria-label="Close booth invitation"
              className="grid size-10 shrink-0 place-items-center rounded-full text-[#6B4E5D] hover:bg-[#FAF1F4] hover:text-[#26161F] cursor-pointer"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <h2 id="booth-share-title" className="mt-2 font-heading text-xl font-bold text-[#26161F]">Invite your partner</h2>
          <p className="mt-1.5 text-sm font-sans leading-relaxed text-[#6B4E5D]">
            Send this link to your partner. It opens the same Duo booth on their device.
          </p>

          <div className="mt-4">
            <label htmlFor="booth-invitation-link" className="text-xs font-sans font-semibold text-[#4C2F3E]">Booth invitation link</label>
            <input
              id="booth-invitation-link"
              ref={inviteInputRef}
              type="text"
              readOnly
              value={getInviteUrl()}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-1.5 block min-h-11 w-full rounded-xl border border-[#ECD5DF] bg-[#FAF3F6] px-3 text-xs font-mono text-[#26161F]"
            />
          </div>
          <button
            ref={copyLinkRef}
            type="button"
            onClick={handleCopyShareLink}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#E8527D] hover:bg-[#D13D68] px-4 font-heading text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(232,82,125,0.55)] cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97]"
          >
            {isCopied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            <span>{isCopied ? "Link copied" : "Copy booth link"}</span>
          </button>
          {(isCopied || copyFailed) && (
            <p role="status" className="mt-2 text-center text-xs font-sans text-[#6B4E5D]">
              {isCopied ? "Ready to paste in chat." : "Copy the selected link from the field above."}
            </p>
          )}

          {displayBoothCode && (
            <div className="mt-4 rounded-2xl border border-[#F0CAD6] bg-[#FFF5F8] p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-sans font-semibold text-[#6B4E5D]">Unique booth code</p>
                <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.24em] text-[#26161F] select-all">
                  {displayBoothCode}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleRollNewBoothCode}
                  title="Generate a fresh 4-character booth code"
                  className="p-2 rounded-xl bg-white hover:bg-[#FFE8F0] border border-[#F0CAD6] text-[#6B4E5D] hover:text-[#B8325C] cursor-pointer transition-colors"
                  aria-label="Generate new booth code"
                >
                  <RotateCcw className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyBoothCode()}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFE8F0] border border-[#F0CAD6] text-xs font-heading font-bold text-[#B8325C] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {isCodeCopied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5 text-[#E8527D]" />}
                  <span>{isCodeCopied ? "Copied" : "Copy code"}</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowShareModal(false)}
            className="mt-2 flex min-h-11 w-full items-center justify-center text-sm font-sans font-semibold text-[#6B4E5D] hover:text-[#26161F] hover:underline cursor-pointer"
          >
            Continue to booth
          </button>
        </dialog>
      )}

      <footer className="w-full py-3 text-center">
        <span className="text-[11px] font-sans text-[#6B4E5D]">
          Pairfect Photo Booth
        </span>
      </footer>
    </div>
    </>
  );
}
