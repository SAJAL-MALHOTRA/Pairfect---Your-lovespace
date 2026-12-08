"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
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
  Sparkles,
  Users,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLensBoothMedia } from "@/hooks/use-lens-booth-media";
import { useAuth } from "@/components/providers/auth-provider";
import { BoothPrintTheater } from "./booth-print-theater";
import { trackActivationEvent } from "@/lib/analytics";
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
  { key: "none", label: "None", css: "none" },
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

// Strip styles matching reference
export type StripStyleKey = "classic" | "retro_film" | "web_rush";

// Background textures
export type BackgroundTheme = "grid" | "parchment" | "blush" | "pastel";

interface BackgroundOption {
  key: BackgroundTheme;
  label: string;
  className: string;
}

const BACKGROUND_OPTIONS: BackgroundOption[] = [
  { key: "grid", label: "Pairfect Grid", className: "booth-grid-canvas paper-grain" },
  { key: "parchment", label: "Cozy Paper", className: "bg-[var(--bg)] paper-grain" },
  { key: "blush", label: "Rose Sanctuary", className: "bg-[#FFEBF0] paper-grain" },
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

// Rounded rect helper for canvas
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

interface LensBoothViewProps {
  initialSessionId?: string | null;
  initialMode?: "solo" | "duo" | null;
  onExit?: () => void;
}

export default function LensBoothView({
  initialSessionId,
  initialMode,
  onExit,
}: LensBoothViewProps) {
  const { partner, profile, pair } = useAuth();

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
  const [selectedStripStyle, setSelectedStripStyle] = useState<StripStyleKey>("web_rush");
  const [resultFilter, setResultFilter] = useState<BoothFilterKey>("none");
  const [renderedStrip, setRenderedStrip] = useState<{ url: string; style: StripStyleKey; filter: BoothFilterKey } | null>(null);
  const [printError, setPrintError] = useState(false);
  const [renderAttempt, setRenderAttempt] = useState(0);
  const [printTake, setPrintTake] = useState(0);
  const [curtain, setCurtain] = useState<"closed" | "opening" | "open">("closed");
  const printIsCurrent = renderedStrip?.style === selectedStripStyle && renderedStrip.filter === resultFilter;

  const [showShareModal, setShowShareModal] = useState(Boolean(initialSessionId && initialMode === "duo"));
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

  const {
    localVideoRef, remoteVideoRef, getLocalCamera, getPartnerCamera,
    updateLocalCamera, updatePartnerCamera, cameraState, cameraError, startCamera,
    microphoneState, microphoneError, toggleMicrophone, connectionState,
    partnerCameraReady, partnerReadyToCapture, partnerName, reconnect, notifyPartnerCapture,
  } = useLensBoothMedia({
    roomId: boothMode === "duo" ? boothCode : null,
    displayName: "Partner",
    captureOpen: curtain === "open" && boothMode !== "lobby" && screen === "capture",
    onPartnerCapture: handlePartnerCapture,
  });
  const partnerDisplayName = partnerName || partner?.display_name || "your partner";
  const canCapture = cameraState === "ready" && (boothMode !== "duo" || (partnerCameraReady && partnerReadyToCapture));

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
    // Keep the booth accessible even if the animation is interrupted.
    const timeout = window.setTimeout(() => setCurtain("open"), 2400);
    return () => window.clearTimeout(timeout);
  }, [curtain]);

  useEffect(() => {
    if (!showShareModal || curtain !== "open") return;
    const dialog = shareDialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    copyLinkRef.current?.focus();
    return () => dialog.close();
  }, [curtain, showShareModal]);

  useEffect(() => {
    if (!showShareModal || !copyFailed) return;
    inviteInputRef.current?.focus();
    inviteInputRef.current?.select();
  }, [copyFailed, showShareModal]);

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

  // Compose the full-size image used by both the print reveal and download.
  const renderStripToCanvas = useCallback(async (): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 2450;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas rendering is unavailable.");

    const W = canvas.width;
    const H = canvas.height;
    const dateStr = formatBoothDate();
    const filterCss = currentResultFilterObj.css;

    if (capturedFrames.length !== 3) throw new Error("All three photos are needed to print.");
    const loadedImages = await Promise.all(capturedFrames.map(loadImageAsync));
    if (loadedImages.some((image) => image === null)) throw new Error("A captured photo could not be read.");

    if (selectedStripStyle === "retro_film") {
      // 35mm Retro Film Strip
      ctx.fillStyle = "#121214";
      ctx.fillRect(0, 0, W, H);

      // Film sprockets along left and right borders
      const sprocketPitch = 55;
      const totalSprockets = Math.floor(H / sprocketPitch);
      for (let i = 0; i < totalSprockets; i++) {
        const sy = i * sprocketPitch + 16;
        ctx.fillStyle = "#E4E4E7";
        drawRoundedRect(ctx, 16, sy, 18, 30, 4);
        ctx.fill();
        drawRoundedRect(ctx, W - 34, sy, 18, 30, 4);
        ctx.fill();
      }

      // Top title
      ctx.fillStyle = "#E4E4E7";
      ctx.font = "bold 26px ui-monospace, SFMono-Regular, monospace";
      ctx.textAlign = "center";
      ctx.fillText("Pairfect.site", W / 2, 70);

      const marginX = 58;
      const frameW = W - marginX * 2;
      const frameH = 590;
      const startY = 110;
      const gapY = 40;

      loadedImages.forEach((img, idx) => {
        if (!img) return;
        const fy = startY + idx * (frameH + gapY);

        ctx.save();
        if (filterCss !== "none") ctx.filter = filterCss;
        drawRoundedRect(ctx, marginX, fy, frameW, frameH, 8);
        ctx.clip();
        drawImageCover(ctx, img, marginX, fy, frameW, frameH);
        ctx.restore();

        // Frame number annotation
        ctx.fillStyle = "#71717A";
        ctx.font = "bold 18px ui-monospace, monospace";
        ctx.fillText(`▲ ${idx + 24}A`, marginX + 16, fy + frameH + 26);
      });

      // Footer
      ctx.fillStyle = "#A1A1AA";
      ctx.font = "bold 20px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(dateStr, W / 2, H - 40);
    } else if (selectedStripStyle === "classic") {
      // Classic warm paper stock
      ctx.fillStyle = "#f3e6d2";
      ctx.fillRect(0, 0, W, H);

      // Header
      ctx.fillStyle = "#422d2e";
      ctx.font = "italic 46px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("Pairfect.site", W / 2, 85);

      const marginX = 54;
      const frameW = W - marginX * 2;
      const frameH = 610;
      const startY = 125;
      const gapY = 36;

      loadedImages.forEach((img, idx) => {
        if (!img) return;
        const fy = startY + idx * (frameH + gapY);

        ctx.save();
        ctx.fillStyle = "#09090B";
        drawRoundedRect(ctx, marginX - 4, fy - 4, frameW + 8, frameH + 8, 12);
        ctx.fill();
        ctx.restore();

        ctx.save();
        if (filterCss !== "none") ctx.filter = filterCss;
        drawRoundedRect(ctx, marginX, fy, frameW, frameH, 10);
        ctx.clip();
        drawImageCover(ctx, img, marginX, fy, frameW, frameH);
        ctx.restore();
      });

      // Footer
      ctx.fillStyle = "#6a4f46";
      ctx.font = "24px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(dateStr, W / 2, H - 55);
    } else {
      // Web Rush / Candy Love Strip matching reference image
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, W, H);

      // Top logo
      ctx.fillStyle = "#DC2626";
      ctx.font = "bold 48px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Pairfect.site", W / 2, 90);

      // Draw festive candy cane decorations in canvas
      ctx.save();
      ctx.strokeStyle = "#EF4444";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(80, 80, 40, Math.PI, 1.8 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(80, 80);
      ctx.lineTo(80, 160);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(W - 80, 80, 40, 1.2 * Math.PI, 2 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(W - 80, 80);
      ctx.lineTo(W - 80, 160);
      ctx.stroke();
      ctx.restore();

      const marginX = 56;
      const frameW = W - marginX * 2;
      const frameH = 600;
      const startY = 130;
      const gapY = 38;

      loadedImages.forEach((img, idx) => {
        if (!img) return;
        const fy = startY + idx * (frameH + gapY);

        // Red frame outer border
        ctx.save();
        ctx.strokeStyle = "#DC2626";
        ctx.lineWidth = 6;
        drawRoundedRect(ctx, marginX - 3, fy - 3, frameW + 6, frameH + 6, 8);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        if (filterCss !== "none") ctx.filter = filterCss;
        drawRoundedRect(ctx, marginX, fy, frameW, frameH, 6);
        ctx.clip();
        drawImageCover(ctx, img, marginX, fy, frameW, frameH);
        ctx.restore();

        // Decorative candy swirls between frames
        if (idx < 2) {
          const cy = fy + frameH + gapY / 2;
          ctx.save();
          ctx.fillStyle = "#EF4444";
          ctx.beginPath();
          ctx.arc(30, cy, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(W - 30, cy, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      });

      // Bottom candy ribbons
      ctx.save();
      ctx.strokeStyle = "#EF4444";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(70, H - 80);
      ctx.lineTo(70, H - 30);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(W - 70, H - 80);
      ctx.lineTo(W - 70, H - 30);
      ctx.stroke();
      ctx.restore();

      // Footer
      ctx.fillStyle = "#18181B";
      ctx.font = "bold 24px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(dateStr, W / 2, H - 55);
    }

    return canvas;
  }, [capturedFrames, currentResultFilterObj.css, selectedStripStyle]);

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

  const handleRetake = () => {
    setCaptureError(null);
    setRenderedStrip(null);
    setScreen("capture");
  };

  const handlePrintStrip = () => {
    if (captureInProgressRef.current || capturedFrames.length !== 3) return;
    setPrintError(false);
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

  const handleStartDuoWithCode = () => {
    resetCapture();
    const code = generateBoothCode();
    setBoothCode(code);
    setBoothMode("duo");
    setScreen("capture");
    setShowShareModal(true);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + `?mode=duo#booth=${code}`);
    }
  };

  const handleJoinDuoWithCode = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = normalizeBoothCode(joinCodeInput);
    if (!clean) {
      setJoinError("Enter the current booth code, or open the full invitation link.");
      return;
    }
    resetCapture();
    setJoinError(null);
    setBoothCode(clean);
    setBoothMode("duo");
    setScreen("capture");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + `#booth=${clean}`);
    }
  };

  const handleBackToLobby = () => {
    resetCapture();
    setBoothMode("lobby");
    setScreen("capture");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname);
    }
    if (onExit) onExit();
  };

  // Get full invite URL for Duo mode
  const getInviteUrl = () => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/photo-booth#booth=${boothCode}`;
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

      {/* Screen White Flash */}
      <AnimatePresence>
        {screenFlash && (
          <motion.div
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 bg-white z-50 pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* Top Header Bar */}
      <header className="w-full max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {boothMode !== "lobby" ? (
            <button
              onClick={handleBackToLobby}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#F5CAD6] hover:border-pink-300 text-[var(--text)] flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer"
              title="Return to entrance"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : onExit ? (
            <button
              onClick={onExit}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#F5CAD6] hover:border-pink-300 text-[var(--text)] flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <Link
              href="/dashboard"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#F5CAD6] hover:border-pink-300 text-[var(--text)] flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
          )}
          <span className="font-pixel text-[11px] sm:text-xs tracking-wider bg-[var(--burgundy)] text-white px-2.5 sm:px-3 py-1 rounded-md sm:rounded-lg font-bold shadow-xs select-none">
            PAIRFECT
          </span>
          <h1 className="hidden sm:block font-pixel text-sm sm:text-lg tracking-wider text-[var(--text)] uppercase">
            PHOTO BOOTH
          </h1>
        </div>

        {/* Room / Partner Indicator & Invite Button */}
        <div className="flex items-center gap-2">
          {boothMode === "lobby" ? (
            partner?.display_name ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-700 text-xs font-mono font-medium max-sm:hidden">
                <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500" />
                <span>{partner.display_name} • In Pair</span>
              </div>
            ) : null
          ) : boothMode === "solo" ? (
            <>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-800 text-xs font-mono font-medium max-sm:hidden">
                <User className="w-3.5 h-3.5 text-zinc-600" />
                <span>Solo Mode</span>
              </div>
              <button
                onClick={handleStartDuoWithCode}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-zinc-50 border border-zinc-300 text-xs font-semibold text-zinc-800 shadow-xs cursor-pointer transition-all hover:scale-102"
              >
                <Users className="w-3.5 h-3.5 text-red-500" />
                <span>Switch to Duo</span>
              </button>
            </>
          ) : (
            <>
              {partnerCameraReady ? (
                <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-medium shadow-xs max-sm:hidden">
                  <span>{profile?.display_name ? `${profile.display_name} & ${partnerDisplayName}` : partnerDisplayName} • Live Connected</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 text-xs font-mono font-medium max-sm:hidden">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  <span>Waiting for partner</span>
                </div>
              )}

              <button
                onClick={() => setShowShareModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-zinc-50 border border-zinc-300 text-xs font-semibold text-zinc-800 shadow-xs cursor-pointer transition-all hover:scale-102"
              >
                <Share2 className="w-3.5 h-3.5 text-zinc-600" />
                <span>Invite Duo</span>
              </button>
            </>
          )}

          {/* Background switcher trigger */}
          <button
            onClick={() => {
              setShowBgTray(!showBgTray);
            }}
            className="p-2 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 shadow-xs cursor-pointer"
            title="Canvas background"
            aria-expanded={showBgTray}
          >
            <Sparkles className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── BACKGROUND SELECTION TRAY MODAL ── */}
      <AnimatePresence>
        {showBgTray && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-16 right-6 z-40 bg-white border border-zinc-200 rounded-2xl p-3 shadow-xl flex flex-col gap-1.5 w-44"
          >
            <div className="flex items-center justify-between pb-1 border-b border-zinc-100">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
                Background
              </span>
              <button
                onClick={() => setShowBgTray(false)}
                aria-label="Close canvas background"
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {BACKGROUND_OPTIONS.map((bg) => (
              <button
                key={bg.key}
                onClick={() => {
                  setSelectedBackground(bg.key);
                  setShowBgTray(false);
                }}
                className={`text-left px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  selectedBackground === bg.key
                    ? "bg-zinc-900 text-white font-semibold"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                {bg.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ════════════════════════════════════════════════════════════════════════
          SCREEN 1: LOBBY VIEW (When boothMode === "lobby")
          ════════════════════════════════════════════════════════════════════════ */}
      {screen === "capture" && boothMode === "lobby" && (
        <main ref={boothMainRef} tabIndex={-1} className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12 max-w-4xl mx-auto w-full">
          {/* Tagline & Badge */}
          <div className="text-center mb-8 sm:mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-600 text-xs font-mono font-bold uppercase tracking-wider mb-4">
              <Sparkles className="w-3.5 h-3.5 text-red-500" />
              <span>Instant Virtual Photobooth</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-heading font-extrabold text-zinc-900 tracking-tight">
              Capture moments together, or solo.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-zinc-600 max-w-xl mx-auto font-sans leading-relaxed">
              Authentic countdown snaps with vintage film styles, instant 3D photo strip dispenser, and real-time live sync.
            </p>
          </div>

          {/* Mode Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
            {/* CARD 1: SOLO PHOTOBOOTH */}
            <motion.div
              whileHover={{ y: -3 }}
              className="p-6 rounded-3xl bg-white border-2 border-zinc-200/80 hover:border-zinc-900 transition-all shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-900 mb-4">
                  <Camera className="w-6 h-6" />
                </div>
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[10px] font-mono font-semibold uppercase tracking-wider mb-2">
                  Personal Keepsake
                </div>
                <h3 className="font-heading font-bold text-xl text-zinc-900">
                  Solo Photobooth
                </h3>
                <p className="text-xs text-zinc-600 font-sans mt-2 leading-relaxed">
                  Take three portraits on one camera, try different film looks, and print your photo strip.
                </p>
              </div>

              <button
                onClick={handleStartSolo}
                className="mt-6 w-full py-3.5 px-4 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all hover:scale-101 active:scale-99"
              >
                <Camera className="w-4 h-4" />
                <span>Launch Solo Photobooth →</span>
              </button>
            </motion.div>

            {/* CARD 2: DUO PHOTOBOOTH */}
            <motion.div
              whileHover={{ y: -3 }}
              className="p-6 rounded-3xl bg-white border-2 border-zinc-200/80 hover:border-red-500/80 transition-all shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 mb-4">
                  <Users className="w-6 h-6" />
                </div>
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-600 text-[10px] font-mono font-semibold uppercase tracking-wider mb-2">
                  Live Synchronized
                </div>
                <h3 className="font-heading font-bold text-xl text-zinc-900">
                  Duo Photobooth
                </h3>
                <p className="text-xs text-zinc-600 font-sans mt-2 leading-relaxed">
                  Join from two devices and capture both camera feeds side by side.
                </p>

                {/* Quick paired partner option if available */}
                {partner?.display_name && (
                  <button
                    onClick={handleStartDuoWithCode}
                    className="mt-3 w-full py-2 px-3 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500" />
                    <span>Quick Start with {partner.display_name}</span>
                  </button>
                )}

                {/* Join with Code input */}
                <form onSubmit={handleJoinDuoWithCode} className="mt-4 pt-3 border-t border-zinc-100">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={BOOTH_CODE_LENGTH + 6}
                      aria-label="Booth code"
                      autoComplete="off"
                      value={joinCodeInput}
                      onChange={(e) => {
                        setJoinCodeInput(e.target.value.toUpperCase());
                        setJoinError(null);
                      }}
                      placeholder="Enter booth code"
                      className="min-w-0 flex-1 px-3 py-2 text-base sm:text-xs font-mono uppercase rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-500/30"
                    />
                    <button
                      type="submit"
                      disabled={!normalizeBoothCode(joinCodeInput)}
                      className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-mono font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      Join
                    </button>
                  </div>
                  {joinError && (
                    <p role="alert" className="text-[11px] text-red-600 mt-1">{joinError}</p>
                  )}
                </form>
              </div>

              <button
                onClick={handleStartDuoWithCode}
                className="mt-5 w-full py-3.5 px-4 rounded-2xl bg-red-500 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all hover:scale-101 active:scale-99"
              >
                <Share2 className="w-4 h-4" />
                <span>Invite Duo with Code →</span>
              </button>
            </motion.div>
          </div>
        </main>
      )}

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
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-black/50 backdrop-blur-xs text-[10px] font-mono text-white/90 flex items-center gap-1.5">
                    <User className="w-3 h-3 text-red-400" />
                    <span>Solo Studio</span>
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
                  <div className="relative w-full h-full overflow-hidden bg-zinc-850 flex items-center justify-center">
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
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-gradient-to-b from-zinc-900/95 via-zinc-900/90 to-zinc-950/95 text-white">
                        <div className="w-12 h-12 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center mb-2.5 animate-pulse">
                          <Heart className="w-6 h-6 text-red-400 fill-red-400" />
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-white/95">
                          {connectionState === "disconnected"
                            ? "Partner camera disconnected"
                            : connectionState === "connected"
                              ? "Waiting for your partner’s camera"
                              : `Waiting for ${partnerDisplayName}`}
                        </p>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            onClick={handleCopyShareLink}
                            className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-900 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-zinc-700" /> Copy Link
                              </>
                            )}
                          </button>
                        </div>
                        {connectionState === "disconnected" && (
                          <button onClick={reconnect} className="mt-2 text-xs text-white underline cursor-pointer">
                            Retry connection
                          </button>
                        )}
                        <button
                          onClick={handleStartSolo}
                          className="mt-2.5 text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                        >
                          Switch to Solo Photobooth
                        </button>
                      </div>
                    )}

                    <div className="absolute top-3 right-3 max-w-[90%] truncate px-2 py-0.5 rounded-md bg-black/40 backdrop-blur-xs text-[10px] font-mono text-white/90 z-10">
                      <span>{partnerDisplayName}</span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          partnerCameraReady ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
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
                    initial={{ scale: 2, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 450, damping: 25 }}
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
                onClick={toggleFullscreen}
                className="absolute bottom-3 right-3 bg-white hover:bg-zinc-100 text-zinc-900 p-2 rounded-xl shadow-md z-20 cursor-pointer transition-transform hover:scale-105 active:scale-95"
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

            {/* Floating Frosted Glass Dock matching photobooth_studio_redesign */}
            <div className="w-auto mx-auto mt-4 max-w-full px-3 sm:px-6 py-2.5 rounded-full bg-white/85 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgba(232,82,125,0.12)] flex flex-wrap items-center justify-center gap-2 sm:gap-3.5 z-20">
              {/* Speaker / Volume Button */}
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="w-10 h-10 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer"
                title={isMuted ? "Unmute sound" : "Mute sound"}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-zinc-400" /> : <Volume2 className="w-4 h-4 text-zinc-700" />}
              </button>

              {boothMode === "duo" && (
                <button
                  onClick={() => void toggleMicrophone()}
                  disabled={microphoneState === "waiting"}
                  aria-label="Booth audio"
                  aria-pressed={microphoneState === "on"}
                  className="w-10 h-10 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 flex items-center justify-center cursor-pointer"
                >
                  {microphoneState === "on" ? <Mic className="size-4" /> : <MicOff className="size-4 text-red-500" />}
                </button>
              )}

              {/* Centerpiece Burgundy Capture Button */}
              <button
                disabled={isCapturing || !canCapture}
                onClick={() => void runCaptureFlow(true)}
                className="h-12 px-4 sm:px-6 rounded-full bg-[var(--burgundy)] hover:bg-[#D13D68] text-white font-bold text-xs sm:text-sm tracking-wide shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-105 active:scale-95 ring-4 ring-[#E8527D]/20 disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
                <span>Capture (3 Snaps)</span>
              </button>

              {/* Flash Button */}
              <button
                onClick={() => setFlashEnabled(!flashEnabled)}
                className="w-10 h-10 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer"
                title={flashEnabled ? "Screen flash enabled" : "Screen flash disabled"}
              >
                {flashEnabled ? (
                  <Zap className="w-4 h-4 fill-amber-400 text-amber-500" />
                ) : (
                  <ZapOff className="w-4 h-4 text-zinc-400" />
                )}
              </button>

              {/* Zoom Selector Inside Dock */}
              <div className="flex items-center gap-0.5 bg-zinc-100 rounded-full p-0.5 border border-zinc-200/80">
                {([0.5, 1, 2] as const).map((z) => (
                  <button
                    key={z}
                    onClick={() => setZoom(z)}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                      zoom === z
                        ? "bg-white text-zinc-900 shadow-xs font-bold"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>
            </div>

            {/* Circular Filter Carousel directly underneath the dock */}
            <div className="flex items-center justify-start sm:justify-center gap-2 sm:gap-3 mt-3 w-full overflow-x-auto pb-1">
              <button
                onClick={() => {
                  const idx = BOOTH_FILTERS.findIndex((f) => f.key === activeFilter);
                  const prevIdx = (idx - 1 + BOOTH_FILTERS.length) % BOOTH_FILTERS.length;
                  setActiveFilter(BOOTH_FILTERS[prevIdx].key);
                }}
                className="shrink-0 p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-white/60 transition-colors cursor-pointer"
                title="Previous look"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2.5 sm:gap-3.5">
                {BOOTH_FILTERS.map((f) => {
                  const isActive = activeFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      onClick={() => setActiveFilter(f.key)}
                      className="flex flex-col items-center gap-1 group cursor-pointer"
                    >
                      <div
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full p-0.5 transition-all ${
                          isActive
                            ? "border-2 border-[var(--burgundy)] scale-105 ring-2 ring-[#E8527D]/30 shadow-xs"
                            : "border-2 border-white hover:border-zinc-300 opacity-80 group-hover:opacity-100"
                        }`}
                      >
                        <div
                          className="w-full h-full rounded-full bg-gradient-to-tr from-rose-300 via-amber-100 to-rose-200 shadow-inner flex items-center justify-center text-[10px] font-bold text-zinc-800"
                          style={{ filter: f.css }}
                        >
                          <span className="text-[9px] uppercase font-mono tracking-tight">Look</span>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-medium transition-colors whitespace-nowrap ${
                          isActive
                            ? "text-[var(--burgundy)] font-bold"
                            : "text-zinc-600 group-hover:text-zinc-900"
                        }`}
                      >
                        {f.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => {
                  const idx = BOOTH_FILTERS.findIndex((f) => f.key === activeFilter);
                  const nextIdx = (idx + 1) % BOOTH_FILTERS.length;
                  setActiveFilter(BOOTH_FILTERS[nextIdx].key);
                }}
                className="shrink-0 p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-white/60 transition-colors cursor-pointer"
                title="Next look"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Column: Realistic 3D Film Strip Dispenser matching mockup */}
          <div className="flex flex-col items-center w-full max-w-xs lg:w-60 shrink-0">
            <div className="w-full bg-white/95 backdrop-blur-md rounded-3xl p-3.5 border border-[var(--border)] shadow-[0_12px_36px_rgba(232,82,125,0.08)] flex flex-col items-center">
              {/* Dispenser Slot Frame */}
              <div className="w-full h-5 rounded-full bg-zinc-800 border-2 border-zinc-700 shadow-inner mb-3 flex items-center justify-center">
                <span className="w-20 h-1 rounded-full bg-zinc-600/50" />
              </div>

              {/* 3-Shot Photostrip Sliding Out */}
              <div className="w-full bg-[#18181B] rounded-xl p-2.5 shadow-md flex flex-col items-center gap-2 border border-zinc-700">
                {/* 3 Photostrip Frame Windows */}
                {[0, 1, 2].map((idx) => {
                  const frame = capturedFrames[idx];
                  return (
                    <div
                      key={idx}
                      className="w-full aspect-[16/10] rounded-xs bg-zinc-900 border border-white/20 overflow-hidden relative flex items-center justify-center"
                    >
                      {frame ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={frame}
                          alt={`Snap ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-zinc-500">
                          <Camera className="w-4 h-4 text-zinc-600" />
                          <span className="text-[9px] font-mono uppercase tracking-wider">
                            Frame #{idx + 1}
                          </span>
                        </div>
                      )}
                      {frame && capturedFrames.length === 3 && !isCapturing && (
                        <button
                          disabled={!canCapture}
                          onClick={() => void runCaptureFlow(true, idx)}
                          aria-label={`Retake snap ${idx + 1}`}
                          className="absolute right-0 bottom-0 min-h-10 px-2 rounded-tl bg-zinc-900/90 text-xs text-white cursor-pointer disabled:opacity-50"
                        >
                          Retake
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Date & Film Branding */}
                <div className="text-center pt-1">
                  <p className="font-mono text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                    {new Date().toLocaleDateString(undefined, {
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                  <p className="text-[9px] font-pixel text-rose-400/90 tracking-widest mt-0.5">
                    PAIRFECT 400
                  </p>
                </div>
              </div>

              {/* Save & Print Button */}
              <button
                disabled={isCapturing || capturedFrames.length !== 3}
                onClick={handlePrintStrip}
                className="mt-3.5 w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5 text-rose-300" />
                <span>Save & Print Strip</span>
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
            {/* Title */}
            <div>
              <h1 className="font-sans font-extrabold text-3xl sm:text-4xl text-zinc-900 tracking-tight flex items-center gap-2">
                <span>Picture perfect!</span>
                <span aria-hidden="true" className="text-red-500">❤️</span>
              </h1>
            </div>

            {/* FILTERS SECTION */}
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                FILTERS
              </span>
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {/* None Filter */}
                <div className="flex flex-col items-center">
                  <button
                    aria-label="None"
                    aria-pressed={resultFilter === "none"}
                    onClick={() => { setPrintError(false); setResultFilter("none"); }}
                    className={`w-14 h-14 rounded-full border-2 bg-white flex items-center justify-center cursor-pointer transition-all ${
                      resultFilter === "none"
                        ? "border-zinc-900 ring-2 ring-zinc-900/20 shadow-xs"
                        : "border-zinc-300 hover:border-zinc-400"
                    }`}
                  >
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#52525B"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <line x1="5.6" y1="5.6" x2="18.4" y2="18.4" />
                    </svg>
                  </button>
                  <span className="text-xs font-semibold text-zinc-800 mt-1.5">
                    None
                  </span>
                </div>

                {/* Styled Look Filters */}
                {BOOTH_FILTERS.filter((f) => f.key !== "none").map((f) => (
                  <div key={f.key} className="flex flex-col items-center shrink-0">
                    <button
                      aria-label={f.label}
                      aria-pressed={resultFilter === f.key}
                      onClick={() => { setPrintError(false); setResultFilter(f.key); }}
                      className={`relative w-14 h-14 rounded-full overflow-hidden border-2 cursor-pointer transition-all ${
                        resultFilter === f.key
                          ? "border-zinc-900 ring-2 ring-zinc-900/20 shadow-xs scale-105"
                          : "border-zinc-200 hover:border-zinc-400"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={capturedFrames[0]}
                        alt=""
                        style={{ filter: f.css }}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-0 inset-x-0 bg-black/75 text-white text-[8px] font-bold text-center py-0.5 tracking-wider">
                        LOOK
                      </span>
                    </button>
                    <span className="text-[11px] font-medium text-zinc-700 mt-1.5">
                      {f.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* STRIP STYLE SECTION */}
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 block">
                STRIP STYLE
              </span>
              <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_auto] items-center gap-2 sm:gap-3">
                {/* Card 1: Classic */}
                <button
                  aria-pressed={selectedStripStyle === "classic"}
                  onClick={() => { setPrintError(false); setSelectedStripStyle("classic"); }}
                  className={`w-full h-36 sm:h-48 rounded-2xl border-2 bg-white p-2.5 flex flex-col items-center justify-between cursor-pointer transition-all hover:scale-102 ${
                    selectedStripStyle === "classic"
                      ? "border-zinc-900 ring-2 ring-zinc-900/10 shadow-sm"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <div className="w-full flex-1 bg-zinc-50 rounded-lg p-1.5 flex flex-col gap-1 items-center justify-center">
                    <div className="w-full h-7 bg-zinc-200 rounded-xs" />
                    <div className="w-full h-7 bg-zinc-200 rounded-xs" />
                    <div className="w-full h-7 bg-zinc-200 rounded-xs" />
                  </div>
                  <span className="text-xs font-bold text-zinc-800 pt-2">
                    Classic
                  </span>
                </button>

                {/* Card 2: Retro Film */}
                <button
                  aria-pressed={selectedStripStyle === "retro_film"}
                  onClick={() => { setPrintError(false); setSelectedStripStyle("retro_film"); }}
                  className={`w-full h-36 sm:h-48 rounded-2xl border-2 bg-white p-2.5 flex flex-col items-center justify-between cursor-pointer transition-all hover:scale-102 ${
                    selectedStripStyle === "retro_film"
                      ? "border-zinc-900 ring-2 ring-zinc-900/10 shadow-sm"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <div className="w-full flex-1 bg-zinc-900 rounded-lg p-1.5 flex flex-col gap-1 items-center justify-center relative">
                    <div className="w-full h-7 bg-zinc-700 rounded-xs" />
                    <div className="w-full h-7 bg-zinc-700 rounded-xs" />
                    <div className="w-full h-7 bg-zinc-700 rounded-xs" />
                  </div>
                  <span className="text-xs font-bold text-zinc-800 pt-2">
                    Retro Film
                  </span>
                </button>

                {/* Card 3: Web Rush */}
                <button
                  aria-pressed={selectedStripStyle === "web_rush"}
                  onClick={() => { setPrintError(false); setSelectedStripStyle("web_rush"); }}
                  className={`w-full h-36 sm:h-48 rounded-2xl border-2 bg-white p-2.5 flex flex-col items-center justify-between cursor-pointer transition-all hover:scale-102 ${
                    selectedStripStyle === "web_rush"
                      ? "border-red-500 ring-2 ring-red-500/20 shadow-sm"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <div className="w-full flex-1 bg-red-50/70 border border-red-300 rounded-lg p-1.5 flex flex-col gap-1 items-center justify-center">
                    <div className="w-full h-7 bg-red-200 rounded-xs" />
                    <div className="w-full h-7 bg-red-200 rounded-xs" />
                    <div className="w-full h-7 bg-red-200 rounded-xs" />
                  </div>
                  <span className="text-xs font-bold text-red-600 pt-2">
                    Web Rush
                  </span>
                </button>

                {/* Cycle Style Next Arrow */}
                <button
                  onClick={() => {
                    const styles: StripStyleKey[] = [
                      "classic",
                      "retro_film",
                      "web_rush",
                    ];
                    const nextIdx =
                      (styles.indexOf(selectedStripStyle) + 1) % styles.length;
                    setPrintError(false);
                    setSelectedStripStyle(styles[nextIdx]);
                  }}
                  className="w-9 h-9 rounded-full bg-white border border-zinc-200 shadow-sm flex items-center justify-center text-zinc-700 hover:bg-zinc-50 cursor-pointer transition-transform hover:scale-105"
                  title="Next style"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

              <div className="space-y-3 pt-2">
                {printIsCurrent ? (
                  <a
                    href={renderedStrip.url}
                    download="pairfect-photostrip.png"
                    className="w-full min-h-12 px-4 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    Download Strip
                  </a>
                ) : !printError && (
                  <p className="min-h-12 flex items-center justify-center text-sm text-zinc-600" role="status">Preparing your print…</p>
                )}
                <button
                  disabled={!printIsCurrent}
                  onClick={() => setPrintTake(take => take + 1)}
                  className="w-full min-h-11 px-4 rounded-2xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-700 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Printer className="size-4" aria-hidden="true" />
                  Watch Print Animation Again
                </button>
                <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-zinc-600">
                  <button onClick={handleRetake} className="min-h-11 flex items-center gap-1.5 cursor-pointer hover:text-zinc-900">
                    <RotateCcw className="size-4" aria-hidden="true" /> Retake Snaps
                  </button>
                  <button onClick={handleBackToLobby} className="min-h-11 flex items-center gap-1.5 cursor-pointer hover:text-zinc-900">
                    <ArrowLeft className="size-4" aria-hidden="true" /> Change Mode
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

      {showShareModal && curtain === "open" && (
        <dialog
          ref={shareDialogRef}
          aria-labelledby="booth-share-title"
          onCancel={(event) => {
            event.preventDefault();
            setShowShareModal(false);
          }}
          className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-auto rounded-3xl border border-rose-100 bg-white p-5 text-stone-900 shadow-2xl backdrop:bg-black/40 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-700">
              <Users className="size-5" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={() => setShowShareModal(false)}
              aria-label="Close booth invitation"
              className="grid size-11 shrink-0 place-items-center rounded-full text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <h2 id="booth-share-title" className="mt-2 text-xl font-bold">Share your booth</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
            Send this link to your partner. It opens the same booth on their device.
          </p>

          <div className="mt-4">
            <label htmlFor="booth-invitation-link" className="text-xs font-semibold text-stone-700">Booth invitation link</label>
            <input
              id="booth-invitation-link"
              ref={inviteInputRef}
              type="text"
              readOnly
              value={getInviteUrl()}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-1.5 block min-h-11 w-full rounded-xl border border-rose-100 bg-rose-50 px-3 text-xs text-stone-800"
            />
          </div>
          <button
            ref={copyLinkRef}
            type="button"
            onClick={handleCopyShareLink}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-stone-900 px-4 text-sm font-bold text-white hover:bg-stone-800 cursor-pointer"
          >
            {isCopied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            Copy booth link
          </button>
          {(isCopied || copyFailed) && (
            <p role="status" className="mt-2 text-center text-xs text-stone-600">
              {isCopied ? "Link copied." : "Copy the selected link from the field above."}
            </p>
          )}

          <details className="mt-3 rounded-xl border border-stone-200 px-3 text-xs text-stone-700">
            <summary className="flex min-h-11 items-center cursor-pointer font-medium">Use a booth code instead</summary>
            <p className="pb-3 font-mono tracking-wider select-all">{boothCode.match(/.{1,4}/g)?.join(" ")}</p>
          </details>

          <button
            type="button"
            onClick={() => setShowShareModal(false)}
            className="mt-2 flex min-h-11 w-full items-center justify-center text-sm font-semibold text-stone-700 hover:underline cursor-pointer"
          >
            Continue to booth
          </button>
        </dialog>
      )}

      <footer className="w-full py-2 text-center">
        <span className="text-[10px] font-mono text-zinc-400">
          Pairfect LensBooth • Synchronized Memories
        </span>
      </footer>
    </div>
    </>
  );
}
