"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChibiAvatar, DEFAULT_AVATAR_CONFIG } from "@/components/chibi-avatar";
import {
  PresenceDotTone,
  resolveAvatarSource,
} from "@/lib/presence/pair-presence";

export type UserAvatarSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  sm: "w-8 h-8 text-xs",
  md: "w-9 h-9 text-sm",
  lg: "w-10 h-10 text-sm",
  xl: "w-16 h-16 text-xl",
};

interface UserAvatarProps {
  avatarUrl?: string | null;
  displayName?: string | null;
  alt?: string;
  size?: UserAvatarSize;
  isLoading?: boolean;
  fallbackInitial?: string;
  className?: string;
}

interface AvatarImageProps {
  src: string;
  alt: string;
  onStatusChange: (status: "loading" | "loaded" | "error") => void;
}

function AvatarImage({ src, alt, onStatusChange }: AvatarImageProps) {
  const [imageState, setImageState] = useState<"loading" | "loaded" | "error">("loading");
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const imgEl = imgRef.current;
    if (!imgEl || !imgEl.complete) return;

    const rafId = requestAnimationFrame(() => {
      const nextState = imgEl.naturalWidth > 0 ? "loaded" : "error";
      setImageState(nextState);
      onStatusChange(nextState);
    });
    return () => cancelAnimationFrame(rafId);
  }, [src, onStatusChange]);

  if (imageState === "error") {
    return null;
  }

  return (
    <>
      {imageState === "loading" && (
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[#FFE4EA] animate-pulse"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        onLoad={() => {
          setImageState("loaded");
          onStatusChange("loaded");
        }}
        onError={() => {
          setImageState("error");
          onStatusChange("error");
        }}
        className={`w-full h-full object-cover object-center transition-opacity duration-200 ${
          imageState === "loaded" ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
  );
}

/**
 * Reusable warm-styled avatar for desktop sidebar, mobile header, mobile drawer,
 * dashboard partner presence indicator, and profile header.
 * Supports Chibi JSON configs, external/local image URLs, loading skeletons,
 * initial-letter fallbacks, and broken-image recovery.
 */
export function UserAvatar({
  avatarUrl,
  displayName,
  alt,
  size = "md",
  isLoading = false,
  fallbackInitial = "P",
  className = "",
}: UserAvatarProps) {
  const sizeCls = SIZE_CLASSES[size];
  const resolved = useMemo(
    () => resolveAvatarSource(avatarUrl, displayName, fallbackInitial),
    [avatarUrl, displayName, fallbackInitial]
  );

  const accessibleAlt = alt || (displayName?.trim() ? `${displayName.trim()} avatar` : "Profile avatar");

  const [imgStateTracker, setImgStateTracker] = useState<{
    src: string | null;
    status: "loading" | "loaded" | "error";
  }>({ src: null, status: "loading" });

  const imageSrc = resolved.kind === "image" ? resolved.src : null;
  const imageState =
    !imageSrc
      ? "none"
      : imgStateTracker.src === imageSrc
      ? imgStateTracker.status
      : "loading";

  if (isLoading) {
    return (
      <span
        role="status"
        aria-label="Loading avatar"
        data-testid="user-avatar-skeleton"
        className={`relative inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden bg-[#FFE4EA] border border-[#F5CAD6] animate-pulse ${sizeCls} ${className}`}
      />
    );
  }

  const initialChar =
    resolved.kind === "initial"
      ? resolved.initial
      : displayName?.trim()?.charAt(0).toUpperCase() || fallbackInitial;

  const showInitialFallback =
    resolved.kind === "initial" || (imageSrc !== null && imageState === "error");

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden bg-[#FFF1F5] border border-[#F5CAD6] font-heading font-bold text-[#C83E67] shadow-2xs select-none ${sizeCls} ${className}`}
      data-avatar-kind={resolved.kind}
      data-avatar-img-state={imageState}
    >
      {resolved.kind === "chibi" ? (
        <span
          role="img"
          aria-label={accessibleAlt}
          className="w-full h-full flex items-center justify-center bg-[#FAF6EE]"
        >
          <ChibiAvatar
            config={{ ...DEFAULT_AVATAR_CONFIG, ...resolved.config }}
            pose="profile"
            noBackground
            viewBox="39 21 202 214"
            className="w-full h-full"
            aria-hidden="true"
          />
        </span>
      ) : !showInitialFallback && imageSrc ? (
        <AvatarImage
          key={imageSrc}
          src={imageSrc}
          alt={accessibleAlt}
          onStatusChange={(status) =>
            setImgStateTracker({ src: imageSrc, status })
          }
        />
      ) : (
        <span
          role="img"
          aria-label={accessibleAlt}
          data-testid="user-avatar-initial"
          className="leading-none tracking-tight"
        >
          {initialChar}
        </span>
      )}
    </span>
  );
}

interface PresenceDotProps {
  tone: PresenceDotTone;
  showPulse?: boolean;
  className?: string;
}

/**
 * Renders the semantic status indicator dot consistent with Pairfect's palette.
 * Only renders a live emerald online pulse when verified by Realtime presence.
 */
export function PresenceDot({
  tone,
  showPulse = false,
  className = "",
}: PresenceDotProps) {
  if (tone === "skeleton") {
    return (
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full bg-stone-200 animate-pulse shrink-0 ${className}`}
      />
    );
  }

  if (tone === "online") {
    return (
      <span
        aria-hidden="true"
        className={`relative inline-flex w-2 h-2 shrink-0 ${className}`}
      >
        {showPulse && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        )}
        <span className="relative inline-flex rounded-full w-2 h-2 bg-emerald-500" />
      </span>
    );
  }

  if (tone === "pending") {
    return (
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 ${className}`}
      />
    );
  }

  if (tone === "unavailable") {
    return (
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full bg-amber-600/80 shrink-0 ${className}`}
      />
    );
  }

  if (tone === "signed_out") {
    return (
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full bg-rose-300 shrink-0 ${className}`}
      />
    );
  }

  // muted (partner offline / not paired / pair inactive)
  return (
    <span
      aria-hidden="true"
      className={`w-1.5 h-1.5 rounded-full bg-stone-400 shrink-0 ${className}`}
    />
  );
}
