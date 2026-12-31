"use client";

import React, { useEffect, useRef, useState } from "react";
import { renderPairfectStripCanvas, type StripStyleKey } from "@/lib/booth/strip-canvas-renderer";

const poses = ["wave", "popcorn", "hug"].map((pose, index) => ({
  src: `/keepsakes/${pose}.webp`, frame: String(index + 1), alt: "",
}));

export interface BoothStripPreviewProps {
  styleKey: StripStyleKey;
  filterCss: string;
  filterLabel?: string;
  dateLabel?: string;
  photos?: { src: string; alt: string; frame: string }[];
  reducedMotion?: boolean;
  compact?: boolean;
  className?: string;
}

// Only the subjects are examples. The printer and the lobby share one
// renderer for the crop, filters, lettering, paper and exact 5:12 ratio.
export function BoothStripPreview({
  styleKey, filterCss, photos, dateLabel, compact, className = "", filterLabel,
}: BoothStripPreviewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [frames, setFrames] = useState<(HTMLCanvasElement | HTMLImageElement)[]>([]);
  useEffect(() => {
    let disposed = false;
    const source = photos && photos.length >= 3 ? photos.slice(0, 3) : poses;
    Promise.all(source.map(async ({ src }, i) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      if (source !== poses) return image;
      const frame = document.createElement("canvas");
      frame.width = 720;
      frame.height = 520;
      const ctx = frame.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.fillStyle = ["#c7e1f4", "#ffe2bb", "#f6cedc"][i];
      ctx.fillRect(0, 0, 720, 520);
      ctx.drawImage(image, 0, -100, 720, 720);
      return frame;
    })).then(loaded => {
      if (!disposed) {
        setFailed(false);
        setFrames(loaded);
      }
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; };
  }, [photos]);

  useEffect(() => {
    if (!frames.length) return;
    const id = requestAnimationFrame(() => {
      try {
        const ctx = canvas.current?.getContext("2d");
        if (!ctx) throw new Error("Canvas unavailable");
        const strip = renderPairfectStripCanvas(frames, styleKey, filterCss, dateLabel ?? new Date().toLocaleDateString());
        ctx.drawImage(strip, 0, 0, ctx.canvas.width, ctx.canvas.height);
      } catch {
        setFailed(true);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [dateLabel, filterCss, frames, styleKey]);

  return (
    <div className={`relative ${compact ? "w-28" : "w-[126px] sm:w-[164px]"} ${className}`}>
      <canvas ref={canvas} width={450} height={1080}
        aria-label={`Sample strip with ${photos ? "three photographs" : "the Pairfect mascots"} and ${filterLabel || "natural"} film`}
        className="block w-full h-auto bg-white shadow-[0_12px_20px_-8px_#68304645,0_2px_4px_#5e173524]" />
      {failed && <p role="status" className="absolute inset-0 grid place-items-center bg-white text-sm">Preview unavailable</p>}
    </div>
  );
}

export function StripThemeMiniThumb({ styleKey }: { styleKey: StripStyleKey }) {
  if (styleKey === "strawberry_cafe") {
    return (
      <div className="w-7 h-9 rounded-[4px] bg-[#FFF4F7] border border-[#F4A6BD] overflow-hidden flex flex-col shrink-0 shadow-2xs">
        <div className="h-1.5 flex">
          <span className="flex-1 bg-[#FF759B]" />
          <span className="flex-1 bg-white" />
          <span className="flex-1 bg-[#FF759B]" />
          <span className="flex-1 bg-white" />
          <span className="flex-1 bg-[#FF759B]" />
        </div>
        <div className="flex-1 px-1 py-0.5 flex flex-col justify-center gap-0.5">
          <span className="w-full h-1.5 rounded-[1.5px] bg-[#FBD2DF]" />
          <span className="w-full h-1.5 rounded-full bg-[#F9BBD0]" />
          <span className="w-full h-1.5 rounded-[3px] bg-[#FBD2DF]" />
        </div>
      </div>
    );
  }
  if (styleKey === "lilac_film") {
    return (
      <div className="w-7 h-9 rounded-[4px] bg-[#9E92FA] border border-[#8274F2] px-1 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs">
        <span className="w-full h-1.5 rounded-[1px] bg-white/85" />
        <span className="w-full h-1.5 rounded-[1px] bg-white/85" />
        <span className="w-full h-1.5 rounded-[1px] bg-white/85" />
      </div>
    );
  }
  if (styleKey === "doodle_beans") {
    return (
      <div className="relative w-7 h-9 rounded-[4px] bg-white border border-[#3B2632]/70 px-1 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs">
        <span className="w-full h-1.5 rounded-[1px] bg-[#F4E7EC]" />
        <span className="w-full h-1.5 rounded-[1px] bg-[#F4E7EC]" />
        <span className="w-full h-1.5 rounded-[1px] bg-[#F4E7EC]" />
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#FF7AA2] border border-[#2A1B23]" />
        <span className="absolute bottom-0.5 -left-0.5 w-2 h-2 rounded-full bg-[#BDE0FE] border border-[#2A1B23]" />
      </div>
    );
  }
  if (styleKey === "blush_gingham") {
    return (
      <div
        className="w-7 h-9 rounded-[4px] border border-[#F3A8C1] px-1 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs"
        style={{
          backgroundColor: "#FFF5F8",
          backgroundImage:
            "linear-gradient(90deg, rgba(255,168,197,0.45) 50%, transparent 50%), linear-gradient(rgba(255,168,197,0.45) 50%, transparent 50%)",
          backgroundSize: "6px 6px",
        }}
      >
        <span className="w-full h-1.5 rounded-[1px] bg-white border border-[#F4B4CA]" />
        <span className="w-full h-1.5 rounded-[1px] bg-white border border-[#F4B4CA]" />
        <span className="w-full h-1.5 rounded-[1px] bg-white border border-[#F4B4CA]" />
      </div>
    );
  }
  if (styleKey === "retro_film") {
    return (
      <div className="w-7 h-9 rounded-[4px] bg-[#18151A] border border-[#3A333E] px-1.5 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs">
        <span className="w-full h-1.5 rounded-[1px] bg-[#524959]" />
        <span className="w-full h-1.5 rounded-[1px] bg-[#524959]" />
        <span className="w-full h-1.5 rounded-[1px] bg-[#524959]" />
      </div>
    );
  }
  return (
    <div className="w-7 h-9 rounded-[4px] bg-[#FFFDF9] border border-[#EED3DD] px-1 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs">
      <span className="w-full h-1.5 rounded-[1px] bg-[#F2E6EA]" />
      <span className="w-full h-1.5 rounded-[1px] bg-[#F2E6EA]" />
      <span className="w-full h-1.5 rounded-[1px] bg-[#F2E6EA]" />
    </div>
  );
}
