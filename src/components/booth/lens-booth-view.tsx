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
  Check,
  Share2,
  Copy,
  ArrowLeft,
  X,
  ArrowRight,
  SlidersHorizontal,
  Users,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLensBoothMedia } from "@/hooks/use-lens-booth-media";
import { useAuth } from "@/components/providers/auth-provider";
import { BoothPrintTheater } from "./booth-print-theater";
import curtainStyles from "./booth-curtain.module.css";
import studio from "./booth-studio.module.css";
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
}

const BACKGROUND_OPTIONS: BackgroundOption[] = [
  { key: "grid", label: "Wine velvet" },
  { key: "parchment", label: "Amber" },
  { key: "blush", label: "Rose" },
  { key: "pastel", label: "Dusk" },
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
  initialMode?: "lobby" | "solo" | "duo" | null;
  onExit?: () => void;
}

export default function LensBoothView({
  initialSessionId,
  initialMode,
  onExit,
}: LensBoothViewProps) {
  const { partner } = useAuth();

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
  const [selectedStripStyle, setSelectedStripStyle] = useState<StripStyleKey>("classic");
  const [resultFilter, setResultFilter] = useState<BoothFilterKey>("none");
  const [renderedStrip, setRenderedStrip] = useState<{ url: string; style: StripStyleKey; filter: BoothFilterKey } | null>(null);
  const [printError, setPrintError] = useState(false);
  const [renderAttempt, setRenderAttempt] = useState(0);
  const [printTake, setPrintTake] = useState(0);
  const [showEntrance, setShowEntrance] = useState(true);
  const printIsCurrent = renderedStrip?.style === selectedStripStyle && renderedStrip.filter === resultFilter;

  const [showShareModal, setShowShareModal] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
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
    captureOpen: boothMode !== "lobby" && screen === "capture",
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
    setShowEntrance(boothMode === "lobby");
    setShowBgTray(false);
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
  }, [boothMode, getLocalCamera, getPartnerCamera, notifyPartnerCapture, captureFrame, isMuted, playShutterSound, flashEnabled, capturedFrames]);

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

  const handleRetake = () => {
    setCaptureError(null);
    setShowEntrance(false);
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
      window.history.replaceState(null, "", window.location.pathname + `#booth=${code}`);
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
    const url = getInviteUrl();
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement("textarea");
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      setIsCopied(false);
    }
  };

  return (
    <div
      ref={containerRef}
      data-light={selectedBackground}
      className={`relative flex flex-col ${studio.room}`}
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

      <header className={"w-full max-w-6xl mx-auto px-4 sm:px-8 flex items-center justify-between z-30 " + studio.header}>
        <div className="flex items-center gap-3">
          {boothMode !== "lobby" || onExit ? (
            <button type="button" onClick={boothMode !== "lobby" ? handleBackToLobby : onExit} className={studio.headerControl} aria-label={boothMode !== "lobby" ? "Return to entrance" : "Back to Dashboard"}>
              <ArrowLeft className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <Link href="/dashboard" className={studio.headerControl} aria-label="Back to Dashboard">
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
          )}
          <span className={studio.wordmark}>Pairfect<span aria-hidden="true">.</span></span>
        </div>
        <div className="flex items-center flex-wrap justify-end gap-2">
          {boothMode === "solo" && screen === "capture" && (
            <button type="button" onClick={handleStartDuoWithCode} className={studio.headerControl}>
              <Users className="size-4" aria-hidden="true" /> Switch to Duo
            </button>
          )}
          {boothMode === "duo" && screen === "capture" && (
            <>
              <span className={studio.status}>{partnerCameraReady ? "Partner connected" : "Waiting for partner"}</span>
              <button type="button" onClick={() => setShowShareModal(true)} className={studio.headerControl}>
                <Share2 className="size-4" aria-hidden="true" /> Invite Duo
              </button>
            </>
          )}
          {boothMode !== "lobby" && <button type="button" onClick={() => setShowBgTray(!showBgTray)} className={studio.headerControl} title="Studio lighting" aria-label="Studio lighting" aria-expanded={showBgTray}>
            <SlidersHorizontal className="size-4" aria-hidden="true" />
          </button>}
        </div>
      </header>

      {/* ── BACKGROUND SELECTION TRAY MODAL ── */}
      <AnimatePresence>
        {showBgTray && boothMode !== "lobby" && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`absolute top-16 right-4 z-40 rounded-lg p-3 flex flex-col gap-1.5 w-44 ${studio.sheet}`}
          >
            <div className="flex items-center justify-between pb-1">
              <span className={studio.eyebrow}>
                Lighting
              </span>
              <button
                onClick={() => setShowBgTray(false)}
                className={studio.headerControl}
                aria-label="Close studio lighting"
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
                aria-pressed={selectedBackground === bg.key}
                className={selectedBackground === bg.key ? studio.primary : studio.secondary}
              >
                {bg.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {screen === "capture" && (
        <div className={curtainStyles.stage}>
          {(boothMode === "lobby" || showEntrance) && (
            <div
              aria-hidden="true"
              className={curtainStyles.curtain}
              data-opening={boothMode !== "lobby"}
              onAnimationEnd={() => setShowEntrance(false)}
            />
          )}
          {boothMode === "lobby" ? (
            <main className={studio.lobby}>
              <div className={studio.intro}>
                <h1>The photobooth</h1>
                <p>Three photos, one strip to keep. Share a camera or join from two different places.</p>
                <div className={studio.entryActions}>
                  <button type="button" onClick={handleStartSolo} className={studio.primary}>
                    Open curtain <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={handleStartDuoWithCode} className={studio.remoteEntry}>
                    Enter on two devices
                  </button>
                </div>
                <details className={studio.join}>
                  <summary>Join with a booth code</summary>
                  <form onSubmit={handleJoinDuoWithCode}>
                    <input
                      value={joinCodeInput}
                      maxLength={BOOTH_CODE_LENGTH + 6}
                      onChange={event => { setJoinCodeInput(event.target.value.toUpperCase()); setJoinError(null); }}
                      aria-label="Booth code"
                      placeholder="Enter booth code"
                      autoComplete="off"
                      className={studio.field}
                    />
                    <button type="submit" className={studio.primary} disabled={!normalizeBoothCode(joinCodeInput)}>Join</button>
                  </form>
                  {joinError && <p role="alert">{joinError}</p>}
                </details>
              </div>
            </main>
          ) : (
            <main className="flex-1 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-6 sm:gap-8 px-5 py-6 sm:py-9 max-w-6xl mx-auto w-full">
          {/* Left / Center Viewfinder & Controls */}
          <div className="flex-1 flex flex-col items-center w-full max-w-2xl sm:max-w-3xl">
            {/* Main Viewfinder Container */}
            <div className={studio.viewfinder} data-ready={cameraState === "ready"}>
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
                      transform: `scale(${isMirrored ? -zoomScale : zoomScale}, ${zoomScale})`,
                      filter: currentFilterObj.css,
                    }}
                    className="w-full h-full object-cover transition-transform duration-300"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-black/50 backdrop-blur-xs text-[10px] font-mono text-white/90 flex items-center gap-1.5">
                    <User className="w-3 h-3 text-red-400" />
                    <span>Your camera</span>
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
                        transform: `scale(${isMirrored ? -zoomScale : zoomScale}, ${zoomScale})`,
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
                      <div className={studio.waiting}>
                        <p className="text-xs sm:text-sm font-semibold text-white/95">
                          {connectionState === "disconnected"
                            ? "Partner camera disconnected"
                            : connectionState === "connected"
                              ? "Waiting for your partner’s camera"
                              : "Waiting for your partner to join"}
                        </p>
                        <div>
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
                        {connectionState === "disconnected" && <button
                          onClick={reconnect}
                          className="mt-2.5 text-xs text-white underline cursor-pointer"
                        >
                          Retry connection
                        </button>}
                        <button
                          onClick={handleStartSolo}
                          className="mt-2 text-xs text-zinc-300 hover:text-white underline cursor-pointer"
                        >
                          Switch to Solo
                        </button>
                      </div>
                    )}

                    <div className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-black/40 backdrop-blur-xs text-[10px] font-mono text-white/90 flex items-center gap-1.5 z-10">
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
                className={`absolute bottom-3 right-3 z-20 ${studio.tool}`}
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
                  <button type="button" onClick={() => void startCamera()} className={`pointer-events-auto ${studio.primary}`}>
                    <Camera className="size-4" aria-hidden="true" /> Enable camera
                  </button>
                </div>
              )}
            </div>

            <div aria-live="polite" className={`flex flex-col items-center gap-2 px-2 ${studio.cameraFeedback}`}>
              {cameraError ? (
                <>
                  <p>{cameraError}</p>
                  <button type="button" onClick={() => void startCamera()} className={studio.secondary}>
                    Retry camera
                  </button>
                </>
              ) : cameraState === "waiting" ? (
                <p>Waiting for your camera. Allow camera access in your browser if asked.</p>
              ) : boothMode === "duo" && microphoneError ? (
                <p>Booth audio couldn’t start. You can still take photos.</p>
              ) : boothMode === "duo" && partnerCameraReady && !partnerReadyToCapture ? (
                <p>Waiting for your partner’s booth to finish connecting.</p>
              ) : null}
              {captureError && <p>{captureError}</p>}
              {!isCapturing && capturedFrames.length === 3 && <p>Your three snaps are ready to review.</p>}
            </div>

            <div className={studio.controls}>
              <button type="button" onClick={() => setIsMuted(!isMuted)} className={studio.tool} aria-label="Shutter sound" aria-pressed={!isMuted}>
                {isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </button>
              {boothMode === "duo" && (
                <button type="button" onClick={() => void toggleMicrophone()} disabled={microphoneState === "waiting"} className={studio.tool} aria-label="Booth audio" aria-pressed={microphoneState === "on"}>
                  {microphoneState === "on" ? <Mic className="size-4" /> : <MicOff className="size-4" />}
                </button>
              )}
              <button type="button" disabled={isCapturing || !canCapture} onClick={() => void runCaptureFlow(true)} className={studio.shutter}>
                <span aria-hidden="true"><Camera className="size-5" /></span>
                <span>{capturedFrames.length === 3 ? "Retake All" : "Capture 3 Snaps"}</span>
              </button>
              <button type="button" onClick={() => setFlashEnabled(!flashEnabled)} className={studio.tool} aria-label="Screen flash" aria-pressed={flashEnabled}>
                {flashEnabled ? <Zap className="size-4" /> : <ZapOff className="size-4" />}
              </button>
            </div>
            <div className={studio.tuning}>
              <label>Zoom <select value={zoom} className={studio.field} onChange={event => setZoom(Number(event.target.value) as typeof zoom)}>
                {([0.5, 1, 2] as const).map(value => <option key={value} value={value}>{value}×</option>)}
              </select></label>
              <label>Film look <select value={activeFilter} className={studio.field} onChange={event => setActiveFilter(event.target.value as BoothFilterKey)}>
                {BOOTH_FILTERS.map(filter => <option key={filter.key} value={filter.key}>{filter.label}</option>)}
              </select></label>
            </div>
          </div>

          {/* Right Column: Realistic 3D Film Strip Dispenser matching mockup */}
          <section aria-label="Review your snaps" className="flex flex-col items-center w-full lg:w-60 shrink-0">
            <div className={"w-full " + studio.review}>
              <h2>Contact sheet</h2>
              <div className={studio.reviewFilm}>
                {[0, 1, 2].map((idx) => {
                  const frame = capturedFrames[idx];
                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-center ${studio.frame}`}
                    >
                      {frame ? (
                        // This preview uses the locally captured frame.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={frame}
                          alt={`Snap ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className={studio.frameNumber}>
                          <span className="text-[9px] font-mono uppercase tracking-wider">
                            0{idx + 1}
                          </span>
                        </div>
                      )}
                      {frame && !isCapturing && capturedFrames.length === 3 && (
                        <button
                          type="button"
                          disabled={!canCapture}
                          onClick={() => void runCaptureFlow(true, idx)}
                          aria-label={`Retake snap ${idx + 1}`}
                          className={studio.retake}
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
                disabled={isCapturing || capturedFrames.length !== 3}
                onClick={handlePrintStrip}
                className={`${studio.primary} ${studio.printButton}`}
              >
                <Download className="size-4" aria-hidden="true" />
                <span>Print Strip</span>
              </button>
            </div>
          </section>
            </main>
          )}
        </div>
      )}

      {screen === "result" && (
        <main className="flex-1 w-full max-w-4xl mx-auto px-4 pb-6">
          {renderedStrip ? (
            <BoothPrintTheater key={printTake} imageUrl={renderedStrip.url}>
              <div className={`space-y-4 px-1 py-2 ${studio.resultTools}`}>
                <h2 className={studio.resultTitle}>Your portrait strip</h2>
                <p className="text-center text-xs tracking-widest">900 × 2450 pixels · PNG</p>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm font-medium">
                    Paper
                    <select
                      value={selectedStripStyle}
                      onChange={(event) => {
                        setPrintError(false);
                        setSelectedStripStyle(event.target.value as StripStyleKey);
                      }}
                      className={`mt-1 block ${studio.field}`}
                    >
                      <option value="web_rush">Web Rush</option>
                      <option value="classic">Classic</option>
                      <option value="retro_film">Retro Film</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Film look
                    <select
                      value={resultFilter}
                      onChange={(event) => {
                        setPrintError(false);
                        setResultFilter(event.target.value as BoothFilterKey);
                      }}
                      className={`mt-1 block ${studio.field}`}
                    >
                      {BOOTH_FILTERS.map(filter => <option key={filter.key} value={filter.key}>{filter.label}</option>)}
                    </select>
                  </label>
                </div>
                {printIsCurrent ? (
                  <a href={renderedStrip.url} download="pairfect-photostrip.png" className={`w-full ${studio.primary}`}>
                    <Download className="size-4" aria-hidden="true" />
                    Download Strip
                  </a>
                ) : !printError && <p className="text-center text-sm" role="status">Preparing your print…</p>}
                <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm">
                  <button type="button" className="min-h-11 underline underline-offset-4" onClick={handleRetake}>Back to Review</button>
                  <button type="button" disabled={!printIsCurrent} className="min-h-11 underline underline-offset-4 disabled:opacity-40" onClick={() => setPrintTake(take => take + 1)}>Replay Print</button>
                </div>
              </div>
            </BoothPrintTheater>
          ) : !printError && <p role="status" className="rounded-2xl bg-[#2c1827] px-4 py-20 text-center text-rose-100">Preparing your print…</p>}
          {printError && (
            <div className={`my-4 rounded-xl p-4 text-center ${studio.sheet}`}>
              <p role="alert">Your photos are still here. The booth couldn’t prepare the print.</p>
              <button type="button" className="mx-2 min-h-11 underline" onClick={() => { setPrintError(false); setRenderAttempt(attempt => attempt + 1); }}>Try Again</button>
              <button type="button" className="mx-2 min-h-11 underline" onClick={handleRetake}>Back to Review</button>
            </div>
          )}
        </main>
      )}

      {/* ── SHARE / INVITE PARTNER MODAL ── */}
      <AnimatePresence>
        {showShareModal && !showEntrance && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`rounded-xl p-6 max-w-sm w-full space-y-4 ${studio.sheet}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className={studio.sheetHeading}>
                    Share your booth
                  </h3>
                </div>
                <button
                  onClick={() => setShowShareModal(false)}
                  aria-label="Close booth invitation"
                  className={studio.headerControl}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-md bg-[#21161b] border border-[#725143] text-center">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#c6ad9c] block mb-1">
                  Booth Code
                </span>
                <span className="font-mono text-base sm:text-lg font-bold text-[#f3e4cc] tracking-wider">
                  {boothCode.match(/.{1,4}/g)?.join(" ")}
                </span>
              </div>

              <p className="text-xs text-[#c6ad9c] leading-relaxed text-center">
                Share this link with your partner. Both of you choose when to turn on your camera.
              </p>

              <div className="flex items-center gap-2 p-2 rounded-md bg-[#21161b] border border-[#725143]">
                <input
                  type="text"
                  readOnly
                  aria-label="Booth invitation link"
                  value={getInviteUrl()}
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none truncate font-mono"
                />
                <button
                  onClick={handleCopyShareLink}
                  className={studio.primary}
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>

              <button
                onClick={() => setShowShareModal(false)}
                className={`w-full ${studio.secondary}`}
              >
                Close
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
