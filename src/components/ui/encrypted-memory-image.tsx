"use client";

import React, { useState, useEffect, useRef } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/auth-provider";
import {
  resolvePairKey,
  fetchTransportPairKey,
  decryptPhotoBuffer,
  isEncryptedPhotoUrl,
  getCachedDecryptedBlob,
  setCachedDecryptedBlob,
} from "@/lib/crypto/e2ee";

interface EncryptedMemoryImageProps {
  src: string;
  pairId: string;
  stripId?: string;
  position?: number;
  alt?: string;
  className?: string;
  containerClassName?: string;
}

export function EncryptedMemoryImage({
  src,
  pairId,
  stripId = "",
  position = 0,
  alt = "Photo memory",
  className = "w-full h-full object-cover",
  containerClassName = "relative w-full h-full overflow-hidden bg-black/5",
}: EncryptedMemoryImageProps) {
  const { pair } = useAuth();
  const inviteCode = pair?.id === pairId ? pair.invite_code : undefined;
  const isServerEncrypted = Boolean(src) && /\.senc(?:\?|$)/i.test(src);
  const isEncrypted = !isServerEncrypted && isEncryptedPhotoUrl(src);
  const isPrivateStoragePath =
    !isServerEncrypted &&
    !isEncrypted &&
    Boolean(src) &&
    !src.startsWith("http://") &&
    !src.startsWith("https://") &&
    !src.startsWith("blob:") &&
    !src.startsWith("data:") &&
    !src.startsWith("/");
  const [decryptedSrc, setDecryptedSrc] = useState<string | null>(null);
  const [signedPlainSrc, setSignedPlainSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(isEncrypted || isPrivateStoragePath);
  const [decryptError, setDecryptError] = useState<boolean>(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isEncrypted) return;

    let isCancelled = false;
    let activeObjectUrl: string | null = null;
    const controller = new AbortController();
    const cacheKey = `${pairId}:${stripId ?? ""}:${position ?? ""}:${src}`;

    const decryptImage = async () => {
      setDecryptedSrc(null);
      setLoading(true);
      setDecryptError(false);

      try {
        const cachedBlob = getCachedDecryptedBlob(cacheKey);
        if (cachedBlob) {
          if (isCancelled || !mountedRef.current) return;
          activeObjectUrl = URL.createObjectURL(cachedBlob);
          setDecryptedSrc(activeObjectUrl);
          setLoading(false);
          return;
        }

        const key = await resolvePairKey(pairId, inviteCode).catch(() => null);
        if (isCancelled || !mountedRef.current) return;

        let buffer: ArrayBuffer;
        if (
          src.startsWith("http://") ||
          src.startsWith("https://") ||
          src.startsWith("blob:")
        ) {
          const res = await fetch(src, { signal: controller.signal });
          if (!res.ok) throw new Error(`HTTP ${res.status} fetching encrypted image`);
          buffer = await res.arrayBuffer();
        } else {
          const supabase = createClient();
          const { data: signedData, error: signErr } = await supabase.storage
            .from("memories")
            .createSignedUrl(src, 3600);

          if (signErr || !signedData?.signedUrl) {
            throw new Error(
              signErr?.message || "Failed to create signed URL for encrypted image"
            );
          }

          const res = await fetch(signedData.signedUrl, { signal: controller.signal });
          if (!res.ok) throw new Error(`HTTP ${res.status} fetching encrypted image`);
          buffer = await res.arrayBuffer();
        }

        let decryptedBlob: Blob | null = null;
        if (key) {
          try {
            decryptedBlob = await decryptPhotoBuffer(buffer, key, {
              pairId,
              stripId,
              position,
            });
          } catch {
            decryptedBlob = null;
          }
        }
        if (!decryptedBlob) {
          const transportKey = await fetchTransportPairKey(pairId, inviteCode).catch(() => null);
          if (transportKey) {
            try {
              decryptedBlob = await decryptPhotoBuffer(buffer, transportKey, {
                pairId,
                stripId,
                position,
              });
            } catch {
              decryptedBlob = null;
            }
          }
        }
        if (!decryptedBlob) {
          throw new Error("Legacy encrypted photo could not be decoded");
        }

        setCachedDecryptedBlob(cacheKey, decryptedBlob);
        if (isCancelled || !mountedRef.current) return;
        activeObjectUrl = URL.createObjectURL(decryptedBlob);
        setDecryptedSrc(activeObjectUrl);
        setLoading(false);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        if (!isCancelled && mountedRef.current) {
          setDecryptError(true);
          setLoading(false);
        }
      }
    };

    void decryptImage();

    return () => {
      isCancelled = true;
      controller.abort();
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [src, pairId, inviteCode, stripId, position, isEncrypted]);

  useEffect(() => {
    if (!isPrivateStoragePath) return;
    let cancelled = false;
    setLoading(true);
    setSignedPlainSrc(null);
    const supabase = createClient();
    supabase.storage
      .from("memories")
      .createSignedUrl(src, 3600)
      .then(({ data, error }: { data: { signedUrl?: string } | null; error: unknown }) => {
        if (cancelled || !mountedRef.current) return;
        if (!error && data?.signedUrl) {
          setSignedPlainSrc(data.signedUrl);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled && mountedRef.current) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [src, isPrivateStoragePath]);

  if (isServerEncrypted) {
    const apiSrc = `/api/memories/photo?path=${encodeURIComponent(src)}`;
    return (
      <div className={containerClassName}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={apiSrc} alt={alt} className={className} loading="lazy" />
      </div>
    );
  }

  if (!isEncrypted && !isPrivateStoragePath) {
    return (
      <div className={containerClassName}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className={className} loading="lazy" />
      </div>
    );
  }

  if (isPrivateStoragePath) {
    if (loading) {
      return (
        <div className={`${containerClassName} flex items-center justify-center`}>
          <Loader2 className="w-5 h-5 text-[var(--burgundy)] animate-spin" />
        </div>
      );
    }
    if (!signedPlainSrc) {
      return (
        <div className={`${containerClassName} flex items-center justify-center p-4 text-center bg-stone-100`}>
          <span className="text-xs text-[var(--text-soft)]">Photo unavailable</span>
        </div>
      );
    }
    return (
      <div className={containerClassName}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={signedPlainSrc} alt={alt} className={className} loading="lazy" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className={`${containerClassName} flex items-center justify-center`}>
        <div className="flex flex-col items-center gap-2 p-3 text-center">
          <Loader2 className="w-5 h-5 text-[var(--burgundy)] animate-spin" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-soft)]">
            Developing…
          </span>
        </div>
      </div>
    );
  }

  if (decryptError || !decryptedSrc) {
    return (
      <div
        className={`${containerClassName} flex items-center justify-center p-4 text-center bg-stone-100`}
      >
        <div className="flex flex-col items-center gap-1.5 max-w-[200px]">
          <div className="w-8 h-8 rounded-full bg-red-500/10 flex items-center justify-center text-red-600">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <p className="text-xs font-bold text-[var(--text)] font-sans">
            Locked photo
          </p>
          <p className="text-[10px] text-[var(--text-soft)] leading-tight">
            This older photo was saved with an expired device key.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={containerClassName}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={decryptedSrc} alt={alt} className={className} loading="lazy" />
    </div>
  );
}

export default EncryptedMemoryImage;
