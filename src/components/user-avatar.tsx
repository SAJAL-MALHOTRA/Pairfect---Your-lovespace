"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { applySavedPortrait, defaultPortraitFor, PortraitAvatar } from "@/components/chibi-avatar";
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
  portraitIdentity?: string | null;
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
      className={`absolute inset-0 w-full h-full object-cover object-center motion-safe:transition-opacity duration-200 ${
        imageState === "loaded" ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}

export function UserAvatar({
  avatarUrl,
  displayName,
  alt,
  size = "md",
  isLoading = false,
  portraitIdentity,
  className = "",
}: UserAvatarProps) {
  const sizeCls = SIZE_CLASSES[size];
  const resolved = useMemo(
    () => resolveAvatarSource(avatarUrl),
    [avatarUrl]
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
        className={`relative inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden bg-[#FFE4EA] border border-[#E2D7C9] animate-pulse ${sizeCls} ${className}`}
      />
    );
  }

  const showPhoto = imageSrc !== null && imageState !== "error";
  const config = resolved.kind === "chibi"
    ? applySavedPortrait(resolved.config)
    : defaultPortraitFor(portraitIdentity || displayName);

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden bg-[#F2EBE0] border border-[#E2D7C9] font-heading font-bold text-[#C83E67] shadow-2xs select-none ${sizeCls} ${className}`}
      data-avatar-kind={showPhoto ? "image" : resolved.kind === "chibi" ? "chibi" : "portrait"}
      data-avatar-img-state={imageState}
    >
      {imageState !== "loaded" && (
        <PortraitAvatar
          config={config}
          pose="profile"
          viewBox="54 12 172 172"
          className="w-full h-full"
          role={showPhoto ? undefined : "img"}
          aria-label={showPhoto ? undefined : accessibleAlt}
          aria-hidden={showPhoto || undefined}
        />
      )}
      {showPhoto && (
        <AvatarImage
          key={imageSrc}
          src={imageSrc}
          alt={accessibleAlt}
          onStatusChange={(status) =>
            setImgStateTracker({ src: imageSrc, status })
          }
        />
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
