"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Loader2, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/auth-provider";
import {
  resolvePairKey,
  fetchTransportPairKey,
  savePairKey,
  notifyVaultUnlocked,
  VAULT_UNLOCKED_EVENT,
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
  const isEncrypted = isEncryptedPhotoUrl(src);
  const isPrivateStoragePath =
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
  const [keyMissing, setKeyMissing] = useState<boolean>(false);
  const [decryptError, setDecryptError] = useState<boolean>(false);
  const [vaultEpoch, setVaultEpoch] = useState<number>(0);
  const mountedRef = useRef(true);
  const decryptedReadyRef = useRef(false);
  const suppressSelfUnlockRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    const onVaultUnlocked = (e: Event) => {
      if (suppressSelfUnlockRef.current || decryptedReadyRef.current) return;
      const detail = (e as CustomEvent<{ pairId?: string }>).detail;
      if (detail?.pairId && detail.pairId !== pairId) return;
      setVaultEpoch((n) => n + 1);
    };
    window.addEventListener(VAULT_UNLOCKED_EVENT, onVaultUnlocked);
    return () => {
      mountedRef.current = false;
      window.removeEventListener(VAULT_UNLOCKED_EVENT, onVaultUnlocked);
    };
  }, [pairId]);

  useEffect(() => {
    if (!isEncrypted) return;

    let isCancelled = false;
    let activeObjectUrl: string | null = null;
    const controller = new AbortController();
    const cacheKey = `${pairId}:${stripId ?? ""}:${position ?? ""}:${src}`;

    const decryptImage = async () => {
      decryptedReadyRef.current = false;
      setDecryptedSrc(null);
      setLoading(true);
      setKeyMissing(false);
      setDecryptError(false);

      try {
        suppressSelfUnlockRef.current = true;
        const key = await resolvePairKey(pairId, inviteCode);
        suppressSelfUnlockRef.current = false;
        if (isCancelled || !mountedRef.current) return;
        if (!key) {
          setKeyMissing(true);
          setLoading(false);
          return;
        }

        const cachedBlob = getCachedDecryptedBlob(cacheKey);
        if (cachedBlob) {
          if (isCancelled || !mountedRef.current) return;
          activeObjectUrl = URL.createObjectURL(cachedBlob);
          setDecryptedSrc(activeObjectUrl);
          setLoading(false);
          return;
        }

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

        let decryptedBlob: Blob;
        let healedWithTransport: CryptoKey | null = null;
        try {
          decryptedBlob = await decryptPhotoBuffer(buffer, key, {
            pairId,
            stripId,
            position,
          });
        } catch (decryptErr) {
          const transportKey = await fetchTransportPairKey(pairId, inviteCode);
          if (transportKey) {
            decryptedBlob = await decryptPhotoBuffer(buffer, transportKey, {
              pairId,
              stripId,
              position,
            });
            healedWithTransport = transportKey;
          } else {
            throw decryptErr;
          }
        }

        setCachedDecryptedBlob(cacheKey, decryptedBlob);
        decryptedReadyRef.current = true;

        if (healedWithTransport) {
          await savePairKey(pairId, healedWithTransport);
          suppressSelfUnlockRef.current = true;
          notifyVaultUnlocked(pairId);
          suppressSelfUnlockRef.current = false;
        }

        if (isCancelled || !mountedRef.current) return;
        activeObjectUrl = URL.createObjectURL(decryptedBlob);
        setDecryptedSrc(activeObjectUrl);
        setLoading(false);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        console.error("[E2EE Image] Decryption error:", err);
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
  }, [src, pairId, inviteCode, stripId, position, isEncrypted, vaultEpoch]);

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

  if (keyMissing) {
    return (
      <div
        className={`${containerClassName} flex items-center justify-center p-4 text-center bg-stone-100 border border-dashed border-[var(--border)]`}
      >
        <div className="flex flex-col items-center gap-1.5 max-w-[200px]">
          <div className="w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-600">
            <Lock className="w-4 h-4" />
          </div>
          <p className="text-xs font-bold text-[var(--text)] font-sans">
            Private photo
          </p>
          <p className="text-[10px] text-[var(--text-soft)] leading-tight">
            Unlock your vault on this device to view.
          </p>
          <Link
            href="/settings?vault=restore"
            onClick={(e) => e.stopPropagation()}
            className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8527D] hover:bg-[#D13D68] text-white text-[10px] font-heading font-bold transition-colors"
          >
            <span>Unlock Vault</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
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
            This photo was sealed with an older recovery phrase.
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
